import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Item,
  Asset,
  MediaAnnotationRecord,
  SyncConflict,
  UserAccount,
  GitHubCredential,
  ConsistencyVault,
  buildBreadcrumbPath,
  wouldCreateCycle,
  getDescendantIds
} from '@smartnotes/shared';
import {
  IconSettings,
  IconPlus,
  IconNote,
  IconSun,
  IconMoon,
  IconSearch,
  IconPanelLeft,
  IconColumns,
  IconMaximize,
  IconPower
} from './components/icons/Icons';
import { TreeRail } from './components/navigation/TreeRail';
import { NoteList } from './components/navigation/NoteList';
import { RichEditor } from './components/editor/RichEditor';
import { GitHubTokenManager } from './components/github/GitHubTokenManager';
import { ConsistencyWorkspace } from './components/consistency/ConsistencyWorkspace';
import { FocusTimerFloatingBar } from './components/consistency/FocusTimerFloatingBar';
import { AndroidAppView } from './components/mobile/AndroidAppView';
import { MoveItemModal } from './components/modals/MoveItemModal';
import { ConflictModal } from './components/modals/ConflictModal';
import { SyncSettingsModal } from './components/modals/SyncSettingsModal';
import { FolderModal } from './components/modals/FolderModal';
import { NoteModal } from './components/modals/NoteModal';
import { ConfirmDeleteModal } from './components/modals/ConfirmDeleteModal';
import { ExitConfirmModal } from './components/modals/ExitConfirmModal';
import { CommandSearchModal } from './components/modals/CommandSearchModal';
import { WorkspaceWelcome } from './components/workspace/WorkspaceWelcome';
import { isSampleOrPrototypeItem } from './sampleData';
import {
  dbGetAllItems,
  dbSaveItem,
  dbSaveItemsBatch,
  dbMarkItemDeleted,
  dbDeleteItem,
  dbGetAsset,
  dbSaveAsset,
  dbDeleteAsset,
  StoredAssetRecord,
  dbGetSetting,
  dbSetSetting,
  dbGetOutboxMutations,
  dbRemoveOutboxMutations,
  dbGetGitHubCredentials,
  dbSaveGitHubCredential,
  dbDeleteGitHubCredential,
  dbGetGitHubDeletedTombstones,
  dbGetGitHubVaultUpdatedAt,
  dbSetGitHubVaultUpdatedAt,
  reconcileGitHubCredentials
} from './storage/db';
import {
  dbGetConsistencyVault,
  dbSaveConsistencyVault,
  calculateStreak,
  reconcileConsistencyVaults
} from './storage/consistencyDb';
import {
  auth,
  firebaseGoogleSignIn,
  firebaseAuthenticate,
  firebaseSignOut,
  AUTHORIZED_EMAIL,
  AUTHORIZED_EMAILS,
  isAuthorizedEmail,
  SHARED_VAULT_ID,
  syncItemToFirestore,
  deleteItemInFirestore,
  fetchItemsFromFirestore,
  subscribeToUserItems,
  pushMutationsToFirestore,
  syncGitHubCredentialToFirestore,
  deleteGitHubCredentialInFirestore,
  fetchGitHubCredentialsFromFirestore,
  subscribeToGitHubCredentials,
  SYS_GITHUB_CREDS_ID,
  parseGitHubSyncItem,
  syncGitHubVaultToFirestore,
  SYS_CONSISTENCY_VAULT_ID,
  parseConsistencySyncItem,
  syncConsistencyVaultToFirestore
} from './firebase/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';

const isSystemItem = (item: Item): boolean =>
  item.id === SYS_GITHUB_CREDS_ID ||
  item.title === '__sys_github_credentials__' ||
  item.id === SYS_CONSISTENCY_VAULT_ID ||
  item.title === '__sys_consistency_data__' ||
  item.id.startsWith('sys-');

async function computeSha256(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export const App: React.FC = () => {
  // Core Items & Selection
  const [items, setItems] = useState<Item[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [specialFilter, setSpecialFilter] = useState<'all' | 'projects' | 'pinned' | 'recent' | 'trash' | 'github' | 'consistency'>('all');
  const [githubCredentials, setGithubCredentials] = useState<GitHubCredential[]>([]);
  const [consistencyStreak, setConsistencyStreak] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // States
  const [localSaveState, setLocalSaveState] = useState<'saving' | 'saved' | 'error'>('saved');
  const [cloudSyncState, setCloudSyncState] = useState<'synced' | 'pending' | 'offline' | 'conflict'>('synced');
  const [syncConflict, setSyncConflict] = useState<SyncConflict | null>(null);

  // Layout & UI
  const [isMobileScreen, setIsMobileScreen] = useState<boolean>(window.innerWidth < 860);
  const [previewMobileMode, setPreviewMobileMode] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isNoteListCollapsed, setIsNoteListCollapsed] = useState<boolean>(false);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('light');

  // Modals
  const [isMoveModalOpen, setIsMoveModalOpen] = useState<boolean>(false);
  const [movingItemId, setMovingItemId] = useState<string | null>(null);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Folder Create/Edit Modal
  const [isFolderModalOpen, setIsFolderModalOpen] = useState<boolean>(false);
  const [folderModalMode, setFolderModalMode] = useState<'create' | 'edit'>('create');
  const [folderModalParentId, setFolderModalParentId] = useState<string | null>(null);
  const [folderToEdit, setFolderToEdit] = useState<Item | null>(null);

  // Note Create Modal (with Location / Folder Picker)
  const [isNoteModalOpen, setIsNoteModalOpen] = useState<boolean>(false);
  const [noteModalParentId, setNoteModalParentId] = useState<string | null>(null);

  // Delete Confirmation Modal
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [deleteModalMode, setDeleteModalMode] = useState<'trash' | 'permanent' | 'empty-trash'>('trash');
  const [itemToDelete, setItemToDelete] = useState<Item | null>(null);

  // Command Search Palette (Ctrl+K)
  const [isCommandSearchOpen, setIsCommandSearchOpen] = useState<boolean>(false);

  // Exit Confirmation Modal
  const [isExitModalOpen, setIsExitModalOpen] = useState<boolean>(false);

  // User & Sync Auth
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const consistencySyncTimerRef = useRef<any>(null);
  // Ref to track items that have been created/deleted locally but not yet confirmed by Firestore
  // This prevents the Firestore real-time listener from overwriting pending local mutations
  const localPendingItemsRef = useRef<Map<string, Item>>(new Map());
  const localDeletedItemIdsRef = useRef<Set<string>>(new Set());

  const handleSyncConsistencyVault = useCallback((updatedVault: ConsistencyVault) => {
    const strk = calculateStreak(updatedVault);
    setConsistencyStreak(strk.currentStreak);
    if (!currentUser?.id) return;

    if (consistencySyncTimerRef.current) {
      clearTimeout(consistencySyncTimerRef.current);
    }
    consistencySyncTimerRef.current = setTimeout(() => {
      syncConsistencyVaultToFirestore(currentUser.id, updatedVault).catch(err => {
        console.warn('Failed to sync Consistency vault:', err);
      });
    }, 1200);
  }, [currentUser]);

  // Toast Helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3500);
  };

  const cloudSyncStateRef = useRef(cloudSyncState);
  useEffect(() => {
    cloudSyncStateRef.current = cloudSyncState;
  }, [cloudSyncState]);

  // PWA & Browser Exit Guard
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // In Electron environment, Electron's native dialog handles win.on('close') cleanly
      if ((window as any).electronAPI?.isElectron) {
        return;
      }
      e.preventDefault();
      e.returnValue = 'Are you sure you want to exit Smart Notes? Please ensure all your recent notes and consistency data are synced to the cloud.';
      return e.returnValue;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  // 1. Initial Load & Firebase Auth Persistence
  useEffect(() => {
    let unsubscribeFirestore: (() => void) | null = null;
    let unsubscribeGitHub: (() => void) | null = null;
    let unsubscribeAuth: (() => void) | null = null;

    const initApp = async () => {
      try {
        // Load theme
        const savedTheme = await dbGetSetting<'light' | 'dark' | 'system'>('app_theme', 'light');
        setTheme(savedTheme);
        applyTheme(savedTheme);

        // Load items from local IndexedDB first (instant offline availability)
        let storedItems = (await dbGetAllItems(true)).filter(i => !isSystemItem(i));

        // Purge any dummy sample / prototype demo data from local IndexedDB and trash
        const sampleItems = storedItems.filter(i => isSampleOrPrototypeItem(i));
        if (sampleItems.length > 0) {
          for (const s of sampleItems) {
            await dbDeleteItem(s.id);
          }
          storedItems = storedItems.filter(i => !isSampleOrPrototypeItem(i));
        }

        try {
          await dbDeleteAsset('asset-sample-img');
          await dbDeleteAsset('asset-sample-pdf');
        } catch { }

        setItems(storedItems);
        // On startup / initial load: do not auto-open any note or expand folders
        setSelectedNoteId(null);
        setSelectedFolderId(null);

        // Load GitHub credentials from local IndexedDB
        const storedCreds = await dbGetGitHubCredentials();
        if (storedCreds) {
          setGithubCredentials(storedCreds);
        }

        // Load Consistency vault and streak from local IndexedDB
        try {
          const storedVault = await dbGetConsistencyVault();
          const strk = calculateStreak(storedVault);
          setConsistencyStreak(strk.currentStreak);
        } catch (cErr) {
          console.warn('Initial consistency load notice:', cErr);
        }

        // Setup Firebase Auth State Listener for real-time cloud sync across devices
        if (auth) {
          unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
            if (fbUser) {
              const userEmail = (fbUser.email || '').toLowerCase().trim();
              if (!isAuthorizedEmail(userEmail)) {
                console.warn(`Unauthorized login attempt by ${userEmail}. Signing out.`);
                await firebaseSignOut();
                setCurrentUser(null);
                setAuthToken('');
                setCloudSyncState('offline');
                showToast(`Access Denied: Only authorized accounts (${AUTHORIZED_EMAILS.join(', ')}) are allowed.`);
                return;
              }

              const userAccount: UserAccount = {
                id: SHARED_VAULT_ID,
                email: userEmail,
                displayName: fbUser.displayName || 'Gulesh Patel',
                createdAt: Date.now()
              };
              setAuthToken(SHARED_VAULT_ID);
              setCurrentUser(userAccount);
              await dbSetSetting('auth_token', SHARED_VAULT_ID);
              await dbSetSetting('auth_user', JSON.stringify(userAccount));
              setCloudSyncState('synced');

              // Attach real-time Firestore synchronization listener for items & GitHub vault on the SHARED VAULT
              if (unsubscribeFirestore) unsubscribeFirestore();
              unsubscribeFirestore = subscribeToUserItems(
                SHARED_VAULT_ID,
                async (remoteItems) => {
                  if (remoteItems && remoteItems.length > 0) {
                    // 1. Check if there is a sys-github-credentials sync item in remote items
                    const ghSyncDoc = remoteItems.find(i => i.id === SYS_GITHUB_CREDS_ID || i.title === '__sys_github_credentials__');
                    if (ghSyncDoc) {
                      const parsed = parseGitHubSyncItem(ghSyncDoc);
                      if (parsed) {
                        const local = await dbGetGitHubCredentials();
                        const tombstones = await dbGetGitHubDeletedTombstones();
                        const localVaultTime = await dbGetGitHubVaultUpdatedAt();

                        let reconciled: GitHubCredential[];
                        if (parsed.updatedAt > localVaultTime) {
                          // Remote vault is newer: accept remote creds filtered by local tombstones
                          reconciled = reconcileGitHubCredentials([], parsed.credentials, tombstones);
                          await dbSetGitHubVaultUpdatedAt(parsed.updatedAt);
                        } else {
                          // Local is equal or newer: reconcile local with remote creds
                          reconciled = reconcileGitHubCredentials(local, parsed.credentials, tombstones);
                        }
                        await dbSetSetting('github_credentials', reconciled);
                        setGithubCredentials(reconciled);
                      }
                    }

                    // 2. Check if there is a sys-consistency-data sync item in remote items
                    const consistencySyncDoc = remoteItems.find(i => i.id === SYS_CONSISTENCY_VAULT_ID || i.title === '__sys_consistency_data__');
                    if (consistencySyncDoc) {
                      const parsedVault = parseConsistencySyncItem(consistencySyncDoc);
                      if (parsedVault) {
                        const localVault = await dbGetConsistencyVault();
                        if (!localVault || (parsedVault.updatedAt || 0) >= (localVault.updatedAt || 0)) {
                          const mergedVault = reconcileConsistencyVaults(localVault, parsedVault);
                          await dbSaveConsistencyVault(mergedVault);
                          const strk = calculateStreak(mergedVault);
                          setConsistencyStreak(strk.currentStreak);
                        }
                        // NEVER echo syncConsistencyVaultToFirestore here! We just received it from Firestore.
                      }
                    }

                    // 3. Regular note items (filtered from system items and any sample dummy data)
                    const regularItems = remoteItems.filter(i => !isSystemItem(i) && !isSampleOrPrototypeItem(i));
                    await dbSaveItemsBatch(regularItems);
                    const all = (await dbGetAllItems(true)).filter(i => !isSystemItem(i) && !isSampleOrPrototypeItem(i));

                    // MERGE: Apply locally pending mutations on top of Firestore data to prevent UI flicker.
                    // If user just created/deleted an item and Firestore hasn't confirmed it yet,
                    // we preserve the local pending state instead of overwriting with stale remote data.
                    setItems(prev => {
                      const merged = new Map<string, Item>(all.map(i => [i.id, i]));

                      // Restore any locally-created items that Firestore hasn't echoed back yet
                      localPendingItemsRef.current.forEach((pendingItem, id) => {
                        const inFirestore = all.find(r => r.id === id);
                        if (!inFirestore) {
                          // Not confirmed by Firestore yet - keep the local pending item
                          merged.set(id, pendingItem);
                        } else {
                          // Firestore confirmed it - remove from pending tracker
                          localPendingItemsRef.current.delete(id);
                        }
                      });

                      // Ensure locally-deleted items remain deleted even if Firestore echoes them back
                      localDeletedItemIdsRef.current.forEach(deletedId => {
                        const inFirestore = merged.get(deletedId);
                        if (inFirestore && !inFirestore.isDeleted) {
                          // Firestore hasn't processed the delete yet - keep showing as deleted
                          merged.set(deletedId, { ...inFirestore, isDeleted: true });
                        } else if (inFirestore && inFirestore.isDeleted) {
                          // Firestore confirmed the delete - remove from pending delete tracker
                          localDeletedItemIdsRef.current.delete(deletedId);
                        }
                      });

                      return Array.from(merged.values());
                    });
                    setCloudSyncState('synced');
                  }
                },
                (err) => {
                  console.warn('Real-time sync notice:', err);
                }
              );

              // Attach real-time GitHub credentials listener (for direct collection if permitted)
              if (unsubscribeGitHub) unsubscribeGitHub();
              unsubscribeGitHub = subscribeToGitHubCredentials(
                SHARED_VAULT_ID,
                async (remoteCreds) => {
                  if (remoteCreds) {
                    const local = await dbGetGitHubCredentials();
                    const tombstones = await dbGetGitHubDeletedTombstones();
                    const reconciled = reconcileGitHubCredentials(local, remoteCreds, tombstones);
                    await dbSetSetting('github_credentials', reconciled);
                    setGithubCredentials(reconciled);
                  }
                },
                (err) => {
                  console.warn('Real-time GitHub credentials notice:', err);
                }
              );

              // Merge local items with Firestore to guarantee no offline work is lost
              try {
                // If user has old items under personal UID, migrate them to SHARED_VAULT_ID
                if (fbUser.uid && fbUser.uid !== SHARED_VAULT_ID) {
                  try {
                    const legacyItems = await fetchItemsFromFirestore(fbUser.uid);
                    if (legacyItems && legacyItems.length > 0) {
                      for (const leg of legacyItems) {
                        await syncItemToFirestore(SHARED_VAULT_ID, leg).catch(() => {});
                      }
                    }
                  } catch (legErr) {
                    // Ignore if personal UID has no items
                  }
                }

                const localItems = (await dbGetAllItems(true)).filter(i => !isSystemItem(i) && !isSampleOrPrototypeItem(i));
                for (const item of localItems) {
                  await syncItemToFirestore(SHARED_VAULT_ID, item).catch(() => { });
                }
                const localVault = await dbGetConsistencyVault();
                if (localVault) {
                  await syncConsistencyVaultToFirestore(SHARED_VAULT_ID, localVault).catch(() => { });
                }
                const remote = await fetchItemsFromFirestore(SHARED_VAULT_ID);
                if (remote && remote.length > 0) {
                  // Check if remote items include sys-github-credentials
                  const ghDoc = remote.find(i => i.id === SYS_GITHUB_CREDS_ID || i.title === '__sys_github_credentials__');
                  if (ghDoc) {
                    const parsed = parseGitHubSyncItem(ghDoc);
                    if (parsed) {
                      const local = await dbGetGitHubCredentials();
                      const tombstones = await dbGetGitHubDeletedTombstones();
                      const localVaultTime = await dbGetGitHubVaultUpdatedAt();

                      let reconciled: GitHubCredential[];
                      if (parsed.updatedAt > localVaultTime) {
                        reconciled = reconcileGitHubCredentials([], parsed.credentials, tombstones);
                        await dbSetGitHubVaultUpdatedAt(parsed.updatedAt);
                      } else {
                        reconciled = reconcileGitHubCredentials(local, parsed.credentials, tombstones);
                      }
                      await dbSetSetting('github_credentials', reconciled);
                      setGithubCredentials(reconciled);
                    }
                  }

                  // Check if remote items include sys-consistency-data
                  const consistencyDoc = remote.find(i => i.id === SYS_CONSISTENCY_VAULT_ID || i.title === '__sys_consistency_data__');
                  if (consistencyDoc) {
                    const parsedVault = parseConsistencySyncItem(consistencyDoc);
                    if (parsedVault) {
                      const localVault = await dbGetConsistencyVault();
                      const mergedVault = reconcileConsistencyVaults(localVault, parsedVault);
                      await dbSaveConsistencyVault(mergedVault);
                      const strk = calculateStreak(mergedVault);
                      setConsistencyStreak(strk.currentStreak);
                    }
                  }
                  const regular = remote.filter(i => !isSystemItem(i) && !isSampleOrPrototypeItem(i));
                  await dbSaveItemsBatch(regular);
                  const all = (await dbGetAllItems(true)).filter(i => !isSystemItem(i) && !isSampleOrPrototypeItem(i));
                  setItems(all);
                }
              } catch (mergeErr) {
                console.warn('Initial cloud merge notice:', mergeErr);
              }

              // Guaranteed push of local GitHub credentials to Firestore
              try {
                const localCreds = await dbGetGitHubCredentials();
                const tombstones = await dbGetGitHubDeletedTombstones();
                const vaultUpdatedAt = await dbGetGitHubVaultUpdatedAt();

                await syncGitHubVaultToFirestore(SHARED_VAULT_ID, localCreds, vaultUpdatedAt);
                for (const cred of localCreds) {
                  await syncGitHubCredentialToFirestore(SHARED_VAULT_ID, cred).catch(() => { });
                }
                const remoteCreds = await fetchGitHubCredentialsFromFirestore(SHARED_VAULT_ID);
                if (remoteCreds) {
                  const reconciled = reconcileGitHubCredentials(localCreds, remoteCreds, tombstones);
                  await dbSetSetting('github_credentials', reconciled);
                  setGithubCredentials(reconciled);
                }
              } catch (credMergeErr) {
                console.warn('Initial GitHub cloud merge notice:', credMergeErr);
              }

              // Guaranteed push of local Consistency vault to Firestore
              try {
                const localVault = await dbGetConsistencyVault();
                if (localVault) {
                  await syncConsistencyVaultToFirestore(SHARED_VAULT_ID, localVault);
                }
              } catch (cPushErr) {
                console.warn('Initial Consistency cloud push notice:', cPushErr);
              }

              // Push any pending outbox mutations
              const mutations = await dbGetOutboxMutations();
              if (mutations.length > 0) {
                const applied = await pushMutationsToFirestore(SHARED_VAULT_ID, mutations);
                if (applied.length > 0) {
                  await dbRemoveOutboxMutations(applied);
                }
              }
            } else {
              // Check if we previously had cached user credentials to try auto-connecting
              const token = await dbGetSetting<string | null>('auth_token', null);
              const savedUserStr = await dbGetSetting<string | null>('auth_user', null);
              if (token && savedUserStr) {
                try {
                  const parsed = JSON.parse(savedUserStr);
                  setCurrentUser(parsed);
                  setAuthToken(token);
                } catch {
                  setCloudSyncState('offline');
                }
              } else {
                setCloudSyncState('offline');
              }
            }
          });
        } else {
          console.info('Firebase not configured: Running in local offline mode.');
          const token = await dbGetSetting<string | null>('auth_token', null);
          const savedUserStr = await dbGetSetting<string | null>('auth_user', null);
          if (token && savedUserStr) {
            try {
              const parsed = JSON.parse(savedUserStr);
              setCurrentUser(parsed);
              setAuthToken(token);
            } catch {
              setCloudSyncState('offline');
            }
          } else {
            setCloudSyncState('offline');
          }
        }
      } catch (err) {
        console.error('Failed to initialize app storage:', err);
      }
    };

    initApp();

    // Responsive listener
    const handleResize = () => {
      setIsMobileScreen(window.innerWidth < 860);
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (unsubscribeAuth) unsubscribeAuth();
      if (unsubscribeFirestore) unsubscribeFirestore();
      if (unsubscribeGitHub) unsubscribeGitHub();
    };
  }, []);

  // Theme application helper
  const applyTheme = (t: 'light' | 'dark' | 'system') => {
    let effective = t;
    if (t === 'system') {
      const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      effective = isDark ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', effective);
  };

  const handleThemeChange = async (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    applyTheme(newTheme);
    await dbSetSetting('app_theme', newTheme);
  };

  const handleGoogleLogin = async () => {
    try {
      setCloudSyncState('pending');
      const fbUser = await firebaseGoogleSignIn();
      setAuthToken(fbUser.id);
      setCurrentUser(fbUser);
      await dbSetSetting('auth_token', fbUser.id);
      await dbSetSetting('auth_user', JSON.stringify(fbUser));
      showToast(`Welcome back, ${fbUser.displayName || 'Gulesh'}!`);

      // 1. Push genuine local notes to Firestore so PC and Phone stay synchronized
      const localItems = (await dbGetAllItems(true)).filter(i => !isSystemItem(i) && !isSampleOrPrototypeItem(i));
      for (const item of localItems) {
        await syncItemToFirestore(fbUser.id, item).catch(() => { });
      }

      // Push local consistency vault
      const localVault = await dbGetConsistencyVault();
      if (localVault) {
        await syncConsistencyVaultToFirestore(fbUser.id, localVault).catch(() => { });
      }

      // 2. Fetch all cloud items and merge into local IndexedDB
      const remoteItems = await fetchItemsFromFirestore(fbUser.id);
      if (remoteItems && remoteItems.length > 0) {
        // Reconcile consistency vault if in remote
        const consistencyDoc = remoteItems.find(i => i.id === SYS_CONSISTENCY_VAULT_ID || i.title === '__sys_consistency_data__');
        if (consistencyDoc) {
          const parsedVault = parseConsistencySyncItem(consistencyDoc);
          if (parsedVault) {
            const mergedVault = reconcileConsistencyVaults(localVault, parsedVault);
            await dbSaveConsistencyVault(mergedVault);
            const strk = calculateStreak(mergedVault);
            setConsistencyStreak(strk.currentStreak);
          }
        }

        const regularItems = remoteItems.filter(i => !isSystemItem(i) && !isSampleOrPrototypeItem(i));
        await dbSaveItemsBatch(regularItems);
        const all = (await dbGetAllItems(true)).filter(i => !isSystemItem(i) && !isSampleOrPrototypeItem(i));
        setItems(all);
      }

      setCloudSyncState('synced');
    } catch (fbErr: any) {
      console.warn('Google login attempt failed:', fbErr?.message || fbErr);
      setCloudSyncState('offline');
      throw new Error(fbErr?.message || 'Google Sign-In failed.');
    }
  };

  const handleLogout = async () => {
    setAuthToken(null);
    setCurrentUser(null);
    await dbSetSetting('auth_token', null);
    await dbSetSetting('auth_user', null);
    await firebaseSignOut();
    setCloudSyncState('offline');
    showToast('Signed out of cloud sync.');
  };

  // Background Cloud Sync Loop: Flushes offline outbox mutations to Firestore
  const triggerSync = useCallback(async () => {
    if (!currentUser?.id) {
      setCloudSyncState('offline');
      return;
    }

    try {
      const mutations = await dbGetOutboxMutations();

      // Push pending offline mutations to Cloud Firestore
      if (mutations.length > 0) {
        setCloudSyncState('pending');
        const appliedOpIds = await pushMutationsToFirestore(currentUser.id, mutations);
        if (appliedOpIds.length > 0) {
          await dbRemoveOutboxMutations(appliedOpIds);
        }
      }

      setCloudSyncState('synced');
    } catch (err) {
      console.warn('Firestore background sync loop notice:', err);
      setCloudSyncState('offline');
    }
  }, [currentUser]);

  useEffect(() => {
    // Flush outbox periodically every 60s and whenever coming back online
    // (Real-time cloud updates are pushed instantly by subscribeToUserItems WebSocket)
    const interval = setInterval(triggerSync, 60000);
    const handleOnline = () => triggerSync();
    window.addEventListener('online', handleOnline);
    return () => {
      clearInterval(interval);
      window.removeEventListener('online', handleOnline);
    };
  }, [triggerSync]);

  // Persistent Database & Cloud Sync Helper
  const persistItem = async (item: Item, queueForSync = true) => {
    await dbSaveItem(item, queueForSync);
    if (currentUser?.id) {
      // Fire-and-forget: do NOT await Firestore sync here.
      // Awaiting causes the Firestore onSnapshot to fire BEFORE setItems() runs in the caller,
      // making the UI appear unresponsive (note appears only after app restart).
      // The outbox queue + triggerSync handles guaranteed delivery.
      syncItemToFirestore(currentUser.id, item)
        .then(() => setCloudSyncState('synced'))
        .catch(err => {
          console.warn('Firestore sync notice:', err);
          setCloudSyncState('pending');
        });
    }
  };

  // Note Selection & Editing (allow read-only preview when browsing Trash)
  const selectedNote = items.find(i => i.id === selectedNoteId && (specialFilter === 'trash' || !i.isDeleted)) || null;

  const handleUpdateNote = (updated: Partial<Item>) => {
    if (!selectedNoteId) return;

    setLocalSaveState('saving');
    const now = Date.now();

    let mergedItem: Item | undefined;

    setItems(prev => {
      const next = prev.map(item => {
        if (item.id === selectedNoteId) {
          const m = {
            ...item,
            ...updated,
            version: (item.version || 1) + 1,
            updatedAt: now
          };
          mergedItem = m;
          return m;
        }
        return item;
      });
      return next;
    });

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      try {
        let toSave = mergedItem;
        if (!toSave) {
          const all = await dbGetAllItems(true);
          const found = all.find(i => i.id === selectedNoteId);
          if (found) {
            toSave = {
              ...found,
              ...updated,
              version: (found.version || 1) + 1,
              updatedAt: Date.now()
            };
          }
        }
        if (toSave) {
          await persistItem(toSave, true);
          setLocalSaveState('saved');
        }
      } catch (e) {
        console.error('Failed to autosave note:', e);
        setLocalSaveState('error');
      }
    }, 350);
  };

  // Item Creation Handlers (with Location & Folder Picker Modals)
  const handleOpenCreateNoteModal = (parentId?: string | null) => {
    const pId = parentId !== undefined ? parentId : selectedFolderId;
    setNoteModalParentId(pId || null);
    setIsNoteModalOpen(true);
  };

  const handleNoteModalSubmit = async ({ title, parentId }: { title: string; parentId: string | null }) => {
    const newId = `note-${Date.now()}`;
    const newNote: Item = {
      id: newId,
      kind: 'note',
      title: title || 'Untitled Note',
      parentId: parentId || null,
      orderIndex: items.length,
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isDeleted: false,
      isPinned: false,
      contentHtml: '<p></p>',
      plainText: '',
      assetIds: [],
      mediaAnnotations: [],
      blocks: []
    };

    await persistItem(newNote, true);
    localPendingItemsRef.current.set(newId, newNote);
    setItems(prev => [...prev, newNote]);
    setSelectedNoteId(newId);
    if (parentId) {
      setSelectedFolderId(parentId);
      setSpecialFilter('all');
    }
    showToast(`Note "${newNote.title}" created`);
    if (authToken) triggerSync();
  };

  const handleCreateNote = async (parentId?: string | null) => {
    handleOpenCreateNoteModal(parentId);
  };

  // Folder Modal Handlers (Create & Customize/Rename)
  const handleOpenCreateFolderModal = (parentId?: string | null) => {
    const pId = parentId !== undefined ? parentId : selectedFolderId;
    setFolderModalMode('create');
    setFolderModalParentId(pId || null);
    setFolderToEdit(null);
    setIsFolderModalOpen(true);
  };

  const handleOpenRenameFolderModal = (folderId: string) => {
    const folder = items.find(i => i.id === folderId);
    if (folder) {
      setFolderModalMode('edit');
      setFolderToEdit(folder);
      setFolderModalParentId(folder.parentId);
      setIsFolderModalOpen(true);
    }
  };

  const handleFolderModalSubmit = async ({ title, color, parentId }: { title: string; color: string; parentId?: string | null }) => {
    if (folderModalMode === 'create') {
      const pId = parentId !== undefined ? parentId : selectedFolderId;
      const newFolderId = `folder-${Date.now()}`;
      const newFolder: Item = {
        id: newFolderId,
        kind: 'folder',
        title: title || 'Untitled Folder',
        color: color,
        parentId: pId || null,
        orderIndex: items.length,
        version: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isDeleted: false,
        isPinned: false,
        assetIds: [],
        mediaAnnotations: []
      };

      await persistItem(newFolder, true);
      // Track this folder as locally-pending so the Firestore echo won't overwrite it
      localPendingItemsRef.current.set(newFolderId, newFolder);
      setItems(prev => [...prev, newFolder]);
      setSelectedFolderId(newFolderId);
      setSpecialFilter('all');
      showToast(`Folder "${newFolder.title}" created`);
      if (authToken) triggerSync();
    } else if (folderModalMode === 'edit' && folderToEdit) {
      const nextParentId =
        parentId !== undefined && parentId !== folderToEdit.id && !wouldCreateCycle(items, folderToEdit.id, parentId)
          ? parentId
          : folderToEdit.parentId;
      const updatedFolder: Item = {
        ...folderToEdit,
        title: title || 'Untitled Folder',
        color: color,
        parentId: nextParentId,
        version: folderToEdit.version + 1,
        updatedAt: Date.now()
      };

      await persistItem(updatedFolder, true);
      setItems(prev => prev.map(i => (i.id === updatedFolder.id ? updatedFolder : i)));
      showToast(`Folder "${updatedFolder.title}" updated`);
      if (authToken) triggerSync();
    }
  };

  const handleCreateFolder = async (parentId?: string | null) => {
    handleOpenCreateFolderModal(parentId);
  };

  // Pin / Unpin Note Toggle Handler
  const handleTogglePin = async (itemId: string) => {
    const target = items.find(i => i.id === itemId && !i.isDeleted);
    if (!target) return;

    const updatedItem: Item = {
      ...target,
      isPinned: !target.isPinned,
      version: (target.version || 1) + 1,
      updatedAt: Date.now()
    };

    setItems(prev => prev.map(i => (i.id === itemId ? updatedItem : i)));
    await persistItem(updatedItem, true);
    showToast(updatedItem.isPinned ? `Pinned "${updatedItem.title || 'Untitled'}"` : 'Unpinned note');
    if (authToken) triggerSync();
  };

  // Safe Delete, Permanent Delete & Empty Trash Handlers
  const handleRequestDelete = (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    if (item) {
      setDeleteModalMode(item.isDeleted ? 'permanent' : 'trash');
      setItemToDelete(item);
      setIsDeleteModalOpen(true);
    }
  };

  const handleRequestPermanentDelete = (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    if (item) {
      setDeleteModalMode('permanent');
      setItemToDelete(item);
      setIsDeleteModalOpen(true);
    }
  };

  const handleRequestEmptyTrash = () => {
    setDeleteModalMode('empty-trash');
    setItemToDelete(null);
    setIsDeleteModalOpen(true);
  };

  const handleRestoreItem = async (itemId: string) => {
    const target = items.find(i => i.id === itemId);
    if (!target) return;

    const descIds = getDescendantIds(items, itemId);
    const idsToRestore = new Set([itemId, ...descIds]);
    const now = Date.now();

    // If top restored item's parent is still deleted, detach it to Root so user sees it immediately
    const parentItem = target.parentId ? items.find(i => i.id === target.parentId) : null;
    const detachParent = Boolean(parentItem && parentItem.isDeleted && !idsToRestore.has(parentItem.id));

    idsToRestore.forEach(id => localDeletedItemIdsRef.current.delete(id));

    const updatedList: Item[] = [];
    setItems(prev =>
      prev.map(i => {
        if (!idsToRestore.has(i.id)) return i;
        const restored: Item = {
          ...i,
          isDeleted: false,
          parentId: i.id === itemId && detachParent ? null : i.parentId,
          version: (i.version || 1) + 1,
          updatedAt: now
        };
        updatedList.push(restored);
        localPendingItemsRef.current.set(restored.id, restored);
        return restored;
      })
    );

    for (const restored of updatedList) {
      await persistItem(restored, true);
    }

    showToast(`Restored "${target.title || 'Untitled'}"`);
    if (authToken) triggerSync();
  };

  const handlePermanentDeleteSingle = async (itemId: string) => {
    const descIds = getDescendantIds(items, itemId);
    const allIds = [itemId, ...descIds];
    allIds.forEach(id => {
      localPendingItemsRef.current.delete(id);
      localDeletedItemIdsRef.current.add(id);
    });

    setItems(prev => prev.filter(i => !allIds.includes(i.id)));
    if (selectedNoteId && allIds.includes(selectedNoteId)) {
      setSelectedNoteId(null);
    }

    for (const id of allIds) {
      await dbDeleteItem(id);
      if (currentUser?.id) {
        await deleteItemInFirestore(currentUser.id, id).catch(() => {});
      }
    }
    showToast('Permanently deleted');
  };

  const handleEmptyTrash = async () => {
    const trashed = items.filter(i => i.isDeleted && !isSystemItem(i) && !isSampleOrPrototypeItem(i));
    const trashedIds = trashed.map(i => i.id);
    trashedIds.forEach(id => {
      localPendingItemsRef.current.delete(id);
      localDeletedItemIdsRef.current.add(id);
    });

    setItems(prev => prev.filter(i => !trashedIds.includes(i.id)));
    if (selectedNoteId && trashedIds.includes(selectedNoteId)) {
      setSelectedNoteId(null);
    }

    for (const id of trashedIds) {
      await dbDeleteItem(id);
      if (currentUser?.id) {
        await deleteItemInFirestore(currentUser.id, id).catch(() => {});
      }
    }
    showToast(`Emptied Trash (${trashedIds.length} item${trashedIds.length !== 1 ? 's' : ''})`);
  };

  const handleConfirmDelete = async (itemId: string) => {
    if (deleteModalMode === 'empty-trash' || itemId === '__empty_trash__') {
      await handleEmptyTrash();
    } else if (deleteModalMode === 'permanent') {
      await handlePermanentDeleteSingle(itemId);
    } else {
      await handleDeleteItem(itemId);
    }
    setIsDeleteModalOpen(false);
    setItemToDelete(null);
  };

  const handleCreateChildNote = async () => {
    if (!selectedNoteId) return;
    const newId = `note-${Date.now()}`;
    const childNote: Item = {
      id: newId,
      kind: 'note',
      title: 'Untitled Child Note',
      parentId: selectedNoteId,
      orderIndex: items.length,
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isDeleted: false,
      isPinned: false,
      contentHtml: '<p></p>',
      plainText: '',
      assetIds: [],
      mediaAnnotations: []
    };

    await persistItem(childNote, true);
    // Track this child note as locally-pending so the Firestore echo won't overwrite it
    localPendingItemsRef.current.set(newId, childNote);
    setItems(prev => [...prev, childNote]);
    setSelectedNoteId(newId);
    showToast('Nested child note created');
    if (authToken) triggerSync();
  };

  // Move & Delete Handlers
  const handleOpenMoveModal = (itemId: string) => {
    setMovingItemId(itemId);
    setIsMoveModalOpen(true);
  };

  const handleConfirmMove = async (itemId: string, targetParentId: string | null) => {
    if (wouldCreateCycle(items, itemId, targetParentId)) {
      showToast('Cannot move item into itself or its descendants!');
      return;
    }

    const item = items.find(i => i.id === itemId);
    if (!item) return;

    const updatedItem: Item = {
      ...item,
      parentId: targetParentId,
      version: item.version + 1,
      updatedAt: Date.now()
    };

    await persistItem(updatedItem, true);
    setItems(prev => prev.map(i => (i.id === itemId ? updatedItem : i)));
    setIsMoveModalOpen(false);
    setMovingItemId(null);
    showToast(`Moved "${item.title}" successfully`);
    if (authToken) triggerSync();
  };

  const handleDeleteItem = async (itemId: string) => {
    const descIds = getDescendantIds(items, itemId);
    const allIdsToDelete = [itemId, ...descIds];

    // Track all deleted IDs locally BEFORE async operations so Firestore echo doesn't resurrect them
    allIdsToDelete.forEach(id => {
      localDeletedItemIdsRef.current.add(id);
      // Remove from pending creates if it was just created
      localPendingItemsRef.current.delete(id);
    });

    // Optimistic UI update FIRST - immediate visual feedback
    setItems(prev =>
      prev.map(i =>
        allIdsToDelete.includes(i.id) ? { ...i, isDeleted: true, updatedAt: Date.now() } : i
      )
    );

    if (selectedNoteId && allIdsToDelete.includes(selectedNoteId)) {
      const remainingNotes = items.filter(
        i => i.kind === 'note' && !i.isDeleted && !allIdsToDelete.includes(i.id)
      );
      setSelectedNoteId(remainingNotes.length > 0 ? remainingNotes[0].id : null);
    }

    // Async persistence after UI is already updated
    for (const id of allIdsToDelete) {
      const item = items.find(i => i.id === id);
      await dbMarkItemDeleted(id);
      if (currentUser?.id) {
        await deleteItemInFirestore(currentUser.id, id, item).catch(() => { });
      }
    }

    showToast('Moved to Trash');
    if (authToken) triggerSync();
  };

  // Binary Asset Handlers
  const handleAttachAsset = async (file: File) => {
    if (!selectedNote) return;

    try {
      const sha256 = await computeSha256(file);
      const assetId = `asset-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const storedAsset: StoredAssetRecord = {
        id: assetId,
        sha256,
        mimeType: file.type || 'application/octet-stream',
        byteLength: file.size,
        filename: file.name,
        blob: file,
        createdAt: Date.now(),
        syncState: 'local'
      };

      await dbSaveAsset(storedAsset);

      const existingAssets = selectedNote.assetIds || [];
      handleUpdateNote({
        assetIds: [...existingAssets, assetId]
      });

      showToast(`Attached ${file.name}`);

      // Optional upload if authenticated
      if (authToken) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('id', assetId);
        formData.append('sha256', sha256);
        fetch('/api/assets/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
          body: formData
        }).catch(err => console.log('Asset server backup skipped (offline):', err));
      }
    } catch (err) {
      console.error('Failed to attach asset:', err);
      showToast('Error attaching file');
    }
  };

  const handleDeleteAsset = (assetId: string) => {
    if (!selectedNote) return;
    const remainingAssetIds = (selectedNote.assetIds || []).filter(id => id !== assetId);
    const remainingAnnotations = (selectedNote.mediaAnnotations || []).filter(a => a.assetId !== assetId);

    handleUpdateNote({
      assetIds: remainingAssetIds,
      mediaAnnotations: remainingAnnotations
    });
    showToast('Attachment removed from note');
  };

  const handleSaveAnnotation = (annotation: MediaAnnotationRecord) => {
    if (!selectedNote) return;
    const existing = selectedNote.mediaAnnotations || [];
    const index = existing.findIndex(a => a.assetId === annotation.assetId && a.pageIndex === annotation.pageIndex);

    let next: MediaAnnotationRecord[];
    if (index >= 0) {
      next = [...existing];
      next[index] = annotation;
    } else {
      next = [...existing, annotation];
    }

    handleUpdateNote({ mediaAnnotations: next });
  };

  // GitHub Credentials Handlers
  const handleSaveGitHubCredential = async (data: {
    id?: string;
    username: string;
    token: string;
    label?: string;
    expiresAt: number | null;
  }) => {
    const id = data.id || `gh-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const cred: GitHubCredential = {
      id,
      username: data.username,
      token: data.token,
      label: data.label,
      expiresAt: data.expiresAt,
      createdAt: data.id ? (githubCredentials.find(c => c.id === data.id)?.createdAt || Date.now()) : Date.now(),
      updatedAt: Date.now(),
      userId: currentUser?.id
    };

    const updated = await dbSaveGitHubCredential(cred);
    setGithubCredentials(updated);
    showToast(data.id ? 'GitHub credential updated' : 'GitHub credential saved');

    if (currentUser?.id) {
      const vaultUpdatedAt = await dbGetGitHubVaultUpdatedAt();
      // 1. Guaranteed sync via items collection (sys-github-credentials)
      await syncGitHubVaultToFirestore(currentUser.id, updated, vaultUpdatedAt).catch(err => {
        console.warn('Failed to sync GitHub vault to items collection:', err);
      });
      // 2. Also try direct subcollection
      syncGitHubCredentialToFirestore(currentUser.id, cred).catch(() => { });
    }
  };

  const handleDeleteGitHubCredential = async (id: string) => {
    const updated = await dbDeleteGitHubCredential(id);
    setGithubCredentials(updated);
    showToast('GitHub credential deleted');

    if (currentUser?.id) {
      const vaultUpdatedAt = await dbGetGitHubVaultUpdatedAt();
      // 1. Guaranteed sync via items collection (sys-github-credentials) with updated list
      await syncGitHubVaultToFirestore(currentUser.id, updated, vaultUpdatedAt).catch(err => {
        console.warn('Failed to sync GitHub vault to items collection:', err);
      });
      // 2. Also clean up direct subcollection document
      await deleteGitHubCredentialInFirestore(currentUser.id, id).catch(() => { });
    }
  };

  // Conflict Resolution
  const handleResolveConflict = async (resolvedItem: Item) => {
    await persistItem(resolvedItem, true);
    setItems(prev => prev.map(i => (i.id === resolvedItem.id ? resolvedItem : i)));
    setSyncConflict(null);
    setCloudSyncState('synced');
    showToast('Conflict resolved successfully');
    if (authToken) triggerSync();
  };

  // Breadcrumbs & Children for current selection
  const breadcrumbs = selectedNote ? buildBreadcrumbPath(items, selectedNote.id) : [];
  const childNotes = selectedNote
    ? items.filter(i => i.kind === 'note' && i.parentId === selectedNote.id && !i.isDeleted)
    : [];

  // Filtered notes list for center panel
  const getNotesForList = (): Item[] => {
    let base = items.filter(i => i.kind === 'note' && !isSystemItem(i) && !isSampleOrPrototypeItem(i));

    if (specialFilter === 'trash') {
      return items.filter(i => i.isDeleted && !isSystemItem(i) && !isSampleOrPrototypeItem(i));
    }

    // Active (non-deleted) items
    base = base.filter(i => !i.isDeleted);

    if (specialFilter === 'pinned') {
      return base.filter(i => i.isPinned);
    }

    if (specialFilter === 'projects') {
      if (selectedFolderId) {
        return base.filter(i => i.parentId === selectedFolderId);
      }
      // Show all project notes (notes nested within folders)
      return base.filter(i => i.parentId !== null);
    }

    if (specialFilter === 'recent') {
      return [...base].sort((a, b) => b.updatedAt - a.updatedAt);
    }

    // Filter by selected folder or root
    if (selectedFolderId) {
      return base.filter(i => i.parentId === selectedFolderId);
    }

    return base;
  };

  const currentFolder = items.find(i => i.id === selectedFolderId);
  const parentFolder = currentFolder?.parentId
    ? items.find(i => i.id === currentFolder.parentId)
    : (selectedFolderId ? null : undefined);

  const currentSubfolders = selectedFolderId
    ? items.filter(i => i.kind === 'folder' && i.parentId === selectedFolderId && !i.isDeleted && !isSampleOrPrototypeItem(i))
    : specialFilter === 'projects'
      ? items.filter(i => i.kind === 'folder' && i.parentId === null && !i.isDeleted && !isSampleOrPrototypeItem(i))
      : [];

  const noteListTitle =
    specialFilter === 'pinned'
      ? 'Pinned Notes'
      : specialFilter === 'projects'
        ? (currentFolder ? currentFolder.title : 'Project Notes')
        : specialFilter === 'recent'
          ? 'Recent Notes'
          : specialFilter === 'trash'
            ? 'Trash'
            : currentFolder
              ? currentFolder.title
              : 'All Notes';

  // Global Keyboard Shortcuts (Ctrl+K Command Search, Ctrl+N New Note)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandSearchOpen(prev => !prev);
      } else if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleOpenCreateNoteModal(selectedFolderId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedFolderId]);

  // Toggle mobile/desktop view
  const isMobile = isMobileScreen || previewMobileMode;
  const resolvedTheme =
    theme === 'system'
      ? (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : theme;
  const trashedItemsCount = items.filter(i => i.isDeleted && !isSystemItem(i) && !isSampleOrPrototypeItem(i)).length;

  return (
    <div className="smart-notes-app-root" style={{ width: '100vw', height: '100vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className="toast-notification"
          style={{
            position: 'fixed',
            top: '20px',
            right: '24px',
            background: 'var(--card-dark-accent)',
            color: 'var(--card-dark-text)',
            padding: '10px 18px',
            borderRadius: 'var(--radius-pill)',
            boxShadow: 'var(--shadow-float)',
            fontSize: '0.82rem',
            fontWeight: 600,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--lime-primary)' }} />
          {toastMessage}
        </div>
      )}

      {/* RENDER MODE A: NATIVE FULLSCREEN MOBILE LAYOUT */}
      {isMobile ? (
        <AndroidAppView
          items={items}
          selectedNote={selectedNote}
          breadcrumbs={breadcrumbs}
          childNotes={childNotes}
          localSaveState={localSaveState}
          cloudSyncState={cloudSyncState}
          githubCredentials={githubCredentials}
          consistencyStreak={consistencyStreak}
          onSelectNote={(id) => setSelectedNoteId(id)}
          onUpdateNote={handleUpdateNote}
          onCreateNote={handleCreateNote}
          onCreateFolder={handleCreateFolder}
          onCreateChildNote={handleCreateChildNote}
          onAttachAsset={handleAttachAsset}
          onDeleteAsset={handleDeleteAsset}
          onSaveAnnotation={handleSaveAnnotation}
          onOpenSettings={() => setIsSettingsModalOpen(true)}
          onSaveGitHubCredential={handleSaveGitHubCredential}
          onDeleteGitHubCredential={handleDeleteGitHubCredential}
          onDeleteItem={handleRequestDelete}
          onTogglePin={handleTogglePin}
          onRenameFolder={handleOpenRenameFolderModal}
          onMoveItem={handleOpenMoveModal}
          onRestoreItem={handleRestoreItem}
          onPermanentDeleteItem={handleRequestPermanentDelete}
          onEmptyTrash={handleRequestEmptyTrash}
          onSyncConsistencyVault={handleSyncConsistencyVault}
        />
      ) : (
        /* RENDER MODE B: RESPONSIVE DESKTOP 3-PANE LAYOUT */
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%' }}>
          {/* Desktop 52px Unified Chrome Bar */}
          <header
            style={{
              height: 'var(--header-height)',
              background: 'var(--bg-surface)',
              borderBottom: '1px solid var(--border-subtle)',
              padding: '0 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexShrink: 0,
              zIndex: 100
            }}
          >
            {/* Left: Branding, Rail/Explorer Toggles, & Single Semantic Sync Pill */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--lime-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <IconNote size={16} color="var(--text-on-lime)" />
                </div>
                <span style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
                  Smart Notes
                </span>
              </div>

              <span style={{ width: '1px', height: '16px', background: 'var(--border-subtle)', margin: '0 2px', flexShrink: 0 }} />

              {/* Collapsible Pane Controls */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                <button
                  type="button"
                  className={`editor-tool-btn ${!focusMode && !isSidebarCollapsed ? '' : 'active'}`}
                  onClick={() => {
                    if (focusMode) setFocusMode(false);
                    setIsSidebarCollapsed(prev => !prev);
                  }}
                  title="Toggle Navigation Rail"
                  aria-label="Toggle workspace rail"
                >
                  <IconPanelLeft size={16} />
                </button>
                <button
                  type="button"
                  className={`editor-tool-btn ${!focusMode && !isNoteListCollapsed ? '' : 'active'}`}
                  onClick={() => {
                    if (focusMode) setFocusMode(false);
                    setIsNoteListCollapsed(prev => !prev);
                  }}
                  title="Toggle Note Explorer"
                  aria-label="Toggle note list"
                >
                  <IconColumns size={16} />
                </button>
              </div>

              {/* Single Unified Sync Pill */}
              <span
                role="status"
                className={`badge ${
                  cloudSyncState === 'synced'
                    ? 'badge-synced'
                    : cloudSyncState === 'pending'
                      ? 'badge-syncing'
                      : cloudSyncState === 'conflict'
                        ? 'badge-danger'
                        : 'badge-offline'
                }`}
                style={{ padding: '4px 10px', whiteSpace: 'nowrap' }}
                title={authToken ? 'Connected to Cloud Vault' : 'Offline / Local IndexedDB Vault'}
              >
                <span
                  className={cloudSyncState === 'pending' ? 'pulse-dot' : undefined}
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    background:
                      cloudSyncState === 'synced'
                        ? 'var(--synced)'
                        : cloudSyncState === 'pending'
                          ? 'var(--warning)'
                          : cloudSyncState === 'conflict'
                            ? 'var(--danger)'
                            : 'var(--offline-text)',
                    flexShrink: 0
                  }}
                />
                <span>
                  {localSaveState === 'saving'
                    ? 'Saving...'
                    : cloudSyncState === 'synced'
                      ? authToken
                        ? 'Saved locally · Cloud Synced'
                        : 'Saved locally · Offline'
                      : cloudSyncState === 'pending'
                        ? 'Syncing...'
                        : cloudSyncState === 'conflict'
                          ? 'Sync Conflict'
                          : 'Saved locally · Offline'}
                </span>
              </span>
            </div>

            {/* Center: Global Command Search Trigger (Ctrl+K) */}
            <div style={{ flex: 1, maxWidth: '400px', display: 'flex', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setIsCommandSearchOpen(true)}
                style={{
                  width: '100%',
                  height: '34px',
                  padding: '0 12px',
                  borderRadius: 'var(--radius-pill)',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  transition: 'border-color var(--transition-fast)'
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <IconSearch size={14} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Search notes, folders, prompts...
                  </span>
                </span>
                <kbd
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.68rem',
                    padding: '1px 6px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                    flexShrink: 0
                  }}
                >
                  Ctrl+K
                </kbd>
              </button>
            </div>

            {/* Right: Focus, + New Note Ctrl+N, Theme, Settings, Power Quit */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <button
                type="button"
                className={`editor-tool-btn ${focusMode ? 'active' : ''}`}
                style={{ gap: '5px', padding: '0 10px', height: '32px' }}
                onClick={() => setFocusMode(prev => !prev)}
                title="Focus Mode: Hide side panels"
                aria-label="Toggle Focus Mode"
              >
                <IconMaximize size={14} />
                <span style={{ fontSize: '0.76rem' }}>{focusMode ? 'Exit Focus' : 'Focus'}</span>
              </button>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ height: '32px', minHeight: '32px', padding: '0 14px', gap: '6px' }}
                onClick={() => handleCreateNote(selectedFolderId)}
                title="Create New Note (Ctrl+N)"
              >
                <IconPlus size={14} />
                <span>New Note</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', opacity: 0.72 }}>Ctrl+N</span>
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => handleThemeChange(resolvedTheme === 'light' ? 'dark' : 'light')}
                title={`Switch to ${resolvedTheme === 'light' ? 'Dark' : 'Light'} Mode`}
                aria-label="Toggle Theme"
              >
                {resolvedTheme === 'light' ? <IconMoon size={16} /> : <IconSun size={16} />}
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => setIsSettingsModalOpen(true)}
                title="Workspace Settings & Cloud Account"
                aria-label="Settings"
              >
                <IconSettings size={16} />
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                style={{ color: 'var(--text-secondary)' }}
                onMouseEnter={e => {
                  e.currentTarget.style.color = 'var(--danger-text)';
                  e.currentTarget.style.background = 'var(--danger-bg)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.color = 'var(--text-secondary)';
                  e.currentTarget.style.background = 'transparent';
                }}
                onClick={() => setIsExitModalOpen(true)}
                title="Quit Smart Notes"
                aria-label="Quit Smart Notes"
              >
                <IconPower size={16} />
              </button>
            </div>
          </header>

          {/* Desktop 3-Pane Body Grid */}
          <div style={{ flex: 1, display: 'flex', overflow: 'hidden', minHeight: 0 }}>
            {/* PANE 1: FOLDER TREE RAIL */}
            {!focusMode && !isSidebarCollapsed && (
              <TreeRail
                items={items}
                selectedFolderId={selectedFolderId}
                selectedNoteId={selectedNoteId}
                specialFilter={specialFilter}
                githubCount={githubCredentials.length}
                consistencyStreak={consistencyStreak}
                cloudSyncState={cloudSyncState}
                onSelectFolder={(folderId) => {
                  setSelectedFolderId(folderId);
                  setSpecialFilter('all');
                  setSelectedNoteId(null);
                }}
                onSelectNote={(noteId) => {
                  setSelectedNoteId(noteId);
                  if (specialFilter === 'github' || specialFilter === 'consistency') setSpecialFilter('all');
                }}
                onSelectSpecialFilter={(filter) => {
                  setSpecialFilter(filter);
                  setSelectedFolderId(null);
                  setSelectedNoteId(null);
                }}
                onCreateFolder={handleCreateFolder}
                onRenameFolder={handleOpenRenameFolderModal}
                onCreateNote={handleCreateNote}
                onMoveItem={handleOpenMoveModal}
                onDeleteItem={handleRequestDelete}
              />
            )}

            {/* Full-canvas Modules or Explorer + Editor */}
            {specialFilter === 'consistency' ? (
              <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)' }}>
                <ConsistencyWorkspace onSyncVault={handleSyncConsistencyVault} />
              </main>
            ) : specialFilter === 'github' ? (
              <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)' }}>
                <GitHubTokenManager
                  credentials={githubCredentials}
                  onSaveCredential={handleSaveGitHubCredential}
                  onDeleteCredential={handleDeleteGitHubCredential}
                />
              </main>
            ) : (
              <>
                {/* PANE 2: MIDDLE EXPLORER COLUMN */}
                {!focusMode && !isNoteListCollapsed && (
                  <NoteList
                    title={noteListTitle}
                    folderColor={currentFolder?.color}
                    notes={getNotesForList()}
                    subfolders={currentSubfolders}
                    items={items}
                    parentFolder={parentFolder}
                    selectedNoteId={selectedNoteId}
                    searchQuery={searchQuery}
                    isTrashMode={specialFilter === 'trash'}
                    onSearchChange={setSearchQuery}
                    onSelectNote={(noteId) => setSelectedNoteId(noteId)}
                    onSelectFolder={(folderId) => {
                      setSelectedFolderId(folderId);
                      setSelectedNoteId(null);
                    }}
                    onCreateNote={() => handleCreateNote(selectedFolderId)}
                    onCreateFolder={() => handleOpenCreateFolderModal(selectedFolderId)}
                    onDeleteNote={handleRequestDelete}
                    onTogglePin={handleTogglePin}
                    onRestoreItem={handleRestoreItem}
                    onPermanentDeleteItem={handleRequestPermanentDelete}
                    onEmptyTrash={handleRequestEmptyTrash}
                  />
                )}

                {/* PANE 3: MAIN DOCUMENT CANVAS OR WORKSPACE WELCOME */}
                <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)', minWidth: 0 }}>
                  {selectedNote ? (
                    <RichEditor
                      note={selectedNote}
                      breadcrumbs={breadcrumbs}
                      childNotes={childNotes}
                      localSaveState={localSaveState}
                      cloudSyncState={cloudSyncState}
                      onUpdateNote={handleUpdateNote}
                      onNavigateBreadcrumb={(id) => {
                        if (id) {
                          const target = items.find(i => i.id === id);
                          if (target?.kind === 'note') setSelectedNoteId(id);
                          else setSelectedFolderId(id);
                        } else {
                          setSelectedFolderId(null);
                        }
                      }}
                      onSelectChildNote={(id) => setSelectedNoteId(id)}
                      onCreateChildNote={handleCreateChildNote}
                      onAttachAsset={handleAttachAsset}
                      onDeleteAsset={handleDeleteAsset}
                      onSaveAnnotation={handleSaveAnnotation}
                      onDeleteNote={handleRequestDelete}
                      onTogglePin={handleTogglePin}
                      onMoveNote={handleOpenMoveModal}
                      onRestoreNote={handleRestoreItem}
                      isMobile={isMobile}
                    />
                  ) : (
                    <WorkspaceWelcome
                      items={items}
                      consistencyStreak={consistencyStreak}
                      onOpenCreateNoteModal={handleOpenCreateNoteModal}
                      onOpenCreateFolderModal={handleOpenCreateFolderModal}
                      onSelectNote={(noteId) => setSelectedNoteId(noteId)}
                      onSelectFolder={(folderId) => {
                        setSelectedFolderId(folderId);
                        setSpecialFilter('all');
                      }}
                      onSelectSpecialFilter={setSpecialFilter}
                      isMobile={isMobile}
                    />
                  )}
                </main>
              </>
            )}
          </div>
        </div>
      )}

      {/* Floating Exit Mobile Preview Button (if simulated on desktop) */}
      {previewMobileMode && !isMobileScreen && (
        <button
          type="button"
          className="btn btn-sm"
          style={{
            position: 'fixed',
            top: '12px',
            right: '12px',
            zIndex: 9999,
            background: 'var(--card-dark-accent)',
            color: 'var(--card-dark-text)',
            boxShadow: 'var(--shadow-float)'
          }}
          onClick={() => setPreviewMobileMode(false)}
        >
          Exit Phone View
        </button>
      )}

      {/* MODAL: COMMAND SEARCH PALETTE (Ctrl+K) */}
      <CommandSearchModal
        isOpen={isCommandSearchOpen}
        items={items}
        onClose={() => setIsCommandSearchOpen(false)}
        onSelectNote={(noteId) => {
          setSpecialFilter('all');
          setSelectedNoteId(noteId);
        }}
        onSelectFolder={(folderId) => {
          setSpecialFilter('all');
          setSelectedFolderId(folderId);
          setSelectedNoteId(null);
        }}
        onCreateNote={() => handleOpenCreateNoteModal(selectedFolderId)}
        onCreateFolder={() => handleOpenCreateFolderModal(selectedFolderId)}
        onOpenConsistency={() => {
          setSpecialFilter('consistency');
          setSelectedFolderId(null);
          setSelectedNoteId(null);
        }}
        onOpenGitHubVault={() => {
          setSpecialFilter('github');
          setSelectedFolderId(null);
          setSelectedNoteId(null);
        }}
      />

      {/* MODAL: CYCLE-SAFE MOVE ITEM */}
      <MoveItemModal
        isOpen={isMoveModalOpen}
        movingItemId={movingItemId}
        items={items}
        onClose={() => {
          setIsMoveModalOpen(false);
          setMovingItemId(null);
        }}
        onConfirmMove={handleConfirmMove}
      />

      {/* MODAL: SYNC CONFLICT RESOLUTION */}
      <ConflictModal
        conflict={syncConflict}
        onResolve={handleResolveConflict}
        onDismiss={() => setSyncConflict(null)}
      />

      {/* MODAL: SYNC, ACCOUNTS, APPEARANCE, BACKUP */}
      <SyncSettingsModal
        isOpen={isSettingsModalOpen}
        currentUser={currentUser}
        currentTheme={theme}
        stats={{
          notesCount: items.filter(i => i.kind === 'note' && !i.isDeleted && !isSampleOrPrototypeItem(i)).length,
          foldersCount: items.filter(i => i.kind === 'folder' && !i.isDeleted && !isSampleOrPrototypeItem(i)).length,
          assetsCount: items.filter(i => !isSampleOrPrototypeItem(i)).reduce((acc, n) => acc + (n.assetIds?.length || 0), 0)
        }}
        onClose={() => setIsSettingsModalOpen(false)}
        onThemeChange={handleThemeChange}
        onGoogleLogin={handleGoogleLogin}
        onLogout={handleLogout}
        onRefreshData={async () => {
          const all = (await dbGetAllItems(true)).filter(i => !isSystemItem(i) && !isSampleOrPrototypeItem(i));
          setItems(all);
          const first = all.find(i => i.kind === 'note' && !i.isDeleted);
          if (first) setSelectedNoteId(first.id);
        }}
        onShowToast={showToast}
        onOpenMobilePreview={() => setPreviewMobileMode(true)}
      />

      {/* MODAL: CREATE & RENAME/CUSTOMIZE FOLDER */}
      <FolderModal
        isOpen={isFolderModalOpen}
        mode={folderModalMode}
        parentId={folderModalParentId}
        folderToEdit={folderToEdit}
        items={items}
        onClose={() => {
          setIsFolderModalOpen(false);
          setFolderToEdit(null);
        }}
        onSubmit={handleFolderModalSubmit}
      />

      {/* MODAL: CREATE NOTE WITH LOCATION / FOLDER PICKER */}
      <NoteModal
        isOpen={isNoteModalOpen}
        defaultParentId={noteModalParentId}
        items={items}
        onClose={() => setIsNoteModalOpen(false)}
        onSubmit={handleNoteModalSubmit}
      />

      {/* MODAL: SAFE CONFIRMATION FOR TRASH / PERMANENT DELETE / EMPTY TRASH */}
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        mode={deleteModalMode}
        itemToDelete={itemToDelete}
        items={items}
        trashedCount={trashedItemsCount}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setItemToDelete(null);
        }}
        onConfirmDelete={handleConfirmDelete}
      />

      {/* MODAL: EXIT SMART NOTES CONFIRMATION */}
      <ExitConfirmModal
        isOpen={isExitModalOpen}
        cloudSyncState={cloudSyncState}
        onClose={() => setIsExitModalOpen(false)}
      />

      {/* Floating Active Focus Timer Bar across all views */}
      <FocusTimerFloatingBar
        onOpenFocusView={() => {
          setSpecialFilter('consistency');
          setSelectedFolderId(null);
        }}
      />
    </div>
  );
};

export default App;
