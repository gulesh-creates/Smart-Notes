import React, { useState } from 'react';
import { Item, MediaAnnotationRecord, GitHubCredential, ConsistencyVault } from '@smartnotes/shared';
import { formatShortDate, formatShortDateTime } from '../../utils/dateFormat';
import { isSampleOrPrototypeItem } from '../../sampleData';
import {
  IconFolder,
  IconFolderPlus,
  IconFilePlus,
  IconNote,
  IconSearch,
  IconClock,
  IconSettings,
  IconPlus,
  IconBack,
  IconChevronRight,
  IconTrash,
  IconRestore,
  IconGitHub,
  IconKey,
  IconTarget,
  IconFlame,
  IconPin,
  IconMore,
  IconFolderInput,
  IconSliders,
  IconCheckCircle,
  IconClose
} from '../icons/Icons';
import { RichEditor } from '../editor/RichEditor';
import { GitHubTokenManager } from '../github/GitHubTokenManager';
import { ConsistencyWorkspace } from '../consistency/ConsistencyWorkspace';

export interface AndroidAppViewProps {
  items: Item[];
  selectedNote: Item | null;
  breadcrumbs: Array<{ id: string | null; title: string; kind: 'root' | 'folder' | 'note' }>;
  childNotes: Item[];
  localSaveState: 'saving' | 'saved' | 'error';
  cloudSyncState: 'synced' | 'pending' | 'offline' | 'conflict';
  githubCredentials?: GitHubCredential[];
  consistencyStreak?: number;
  onSelectNote: (id: string) => void;
  onUpdateNote: (updated: Partial<Item>) => void;
  onCreateNote: (parentId?: string | null) => void;
  onCreateFolder: (parentId?: string | null) => void;
  onCreateChildNote: () => void;
  onAttachAsset: (file: File) => void;
  onDeleteAsset: (assetId: string) => void;
  onSaveAnnotation: (annotation: MediaAnnotationRecord) => void;
  onOpenSettings: () => void;
  onSaveGitHubCredential?: (cred: {
    id?: string;
    username: string;
    token: string;
    label?: string;
    expiresAt: number | null;
  }) => Promise<void>;
  onDeleteGitHubCredential?: (id: string) => Promise<void>;
  onSyncConsistencyVault?: (vault: ConsistencyVault) => void;
  onDeleteItem?: (id: string) => void;
  onTogglePin?: (id: string) => void;
  onRenameFolder?: (id: string) => void;
  onMoveItem?: (id: string) => void;
  onRestoreItem?: (id: string) => void;
  onPermanentDeleteItem?: (id: string) => void;
  onEmptyTrash?: () => void;
}

export const AndroidAppView: React.FC<AndroidAppViewProps> = ({
  items,
  selectedNote,
  breadcrumbs,
  childNotes,
  localSaveState,
  cloudSyncState,
  githubCredentials = [],
  consistencyStreak = 0,
  onSelectNote,
  onUpdateNote,
  onCreateNote,
  onCreateFolder,
  onCreateChildNote,
  onAttachAsset,
  onDeleteAsset,
  onSaveAnnotation,
  onOpenSettings,
  onSaveGitHubCredential,
  onDeleteGitHubCredential,
  onSyncConsistencyVault,
  onDeleteItem,
  onTogglePin,
  onRenameFolder,
  onMoveItem,
  onRestoreItem,
  onPermanentDeleteItem,
  onEmptyTrash
}) => {
  const [activeTab, setActiveTab] = useState<'library' | 'search' | 'recent' | 'trash'>('library');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [isGitHubOpen, setIsGitHubOpen] = useState<boolean>(false);
  const [isConsistencyOpen, setIsConsistencyOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [actionSheetItem, setActionSheetItem] = useState<Item | null>(null);

  const cleanItems = items.filter(i => !isSampleOrPrototypeItem(i));
  const activeNotes = cleanItems.filter(i => i.kind === 'note' && !i.isDeleted);
  const activeFolders = cleanItems.filter(i => i.kind === 'folder' && !i.isDeleted);
  const pinnedNotes = activeNotes.filter(n => n.isPinned);
  const trashedItems = cleanItems.filter(i => i.isDeleted).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const recentNotes = [...activeNotes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 12);

  const isNoteChildOfNote = (n: Item): boolean =>
    Boolean(n.parentId && cleanItems.some(p => p.id === n.parentId && p.kind === 'note'));

  const openNoteInEditor = (noteId: string) => {
    onSelectNote(noteId);
    setIsEditorOpen(true);
  };

  const handleBackFromEditor = () => {
    setIsEditorOpen(false);
  };

  // Full-screen GitHub Tokens view
  if (isGitHubOpen) {
    return (
      <div className="android-fullscreen-github" style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)' }}>
        <header
          style={{
            height: '52px',
            padding: '0 12px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            flexShrink: 0
          }}
        >
          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setIsGitHubOpen(false)} aria-label="Back">
            <IconBack size={18} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconGitHub size={18} />
            <span style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-main)' }}>GitHub Tokens Vault</span>
          </div>
        </header>
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <GitHubTokenManager
            credentials={githubCredentials}
            onSaveCredential={onSaveGitHubCredential || (async () => {})}
            onDeleteCredential={onDeleteGitHubCredential || (async () => {})}
          />
        </div>
      </div>
    );
  }

  // Full-screen Consistency Tracker view
  if (isConsistencyOpen) {
    return (
      <div className="android-fullscreen-consistency" style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)' }}>
        <header
          style={{
            height: '52px',
            padding: '0 12px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            flexShrink: 0
          }}
        >
          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setIsConsistencyOpen(false)} aria-label="Back">
            <IconBack size={18} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconFlame size={18} color="var(--warning)" />
            <span style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-main)' }}>Consistency Tracker</span>
          </div>
        </header>
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <ConsistencyWorkspace onSyncVault={onSyncConsistencyVault} />
        </div>
      </div>
    );
  }

  // Full-screen Note Editor on Android
  if (isEditorOpen && selectedNote) {
    return (
      <div className="android-fullscreen-editor" style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-surface)' }}>
        <header
          style={{
            height: '52px',
            padding: '0 10px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button type="button" className="btn btn-ghost btn-icon" onClick={handleBackFromEditor} aria-label="Back to Library" style={{ width: '40px', height: '40px' }}>
              <IconBack size={18} />
            </button>
            <span className={`badge ${localSaveState === 'saving' ? 'badge-syncing' : 'badge-synced'}`} style={{ fontSize: '0.7rem' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: localSaveState === 'saving' ? 'var(--warning)' : 'var(--synced)' }} />
              {localSaveState === 'saving' ? 'Saving' : 'Saved'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {onTogglePin && (
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                style={{
                  width: '40px',
                  height: '40px',
                  color: selectedNote.isPinned ? 'var(--accent-text)' : 'var(--text-secondary)',
                  background: selectedNote.isPinned ? 'var(--accent-soft-bg)' : 'transparent'
                }}
                onClick={() => onTogglePin(selectedNote.id)}
                aria-label={selectedNote.isPinned ? 'Unpin note' : 'Pin note'}
              >
                <IconPin size={17} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              style={{ width: '40px', height: '40px' }}
              onClick={() => setActionSheetItem(selectedNote)}
              aria-label="More note actions"
            >
              <IconMore size={18} />
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={handleBackFromEditor} style={{ minHeight: '34px', padding: '0 14px' }}>
              Done
            </button>
          </div>
        </header>

        <div style={{ flex: 1, overflow: 'hidden' }}>
          <RichEditor
            note={selectedNote}
            breadcrumbs={breadcrumbs}
            childNotes={childNotes}
            localSaveState={localSaveState}
            cloudSyncState={cloudSyncState}
            onUpdateNote={onUpdateNote}
            onNavigateBreadcrumb={(id) => {
              if (id) {
                const target = cleanItems.find(i => i.id === id);
                if (target?.kind === 'note') onSelectNote(id);
                else {
                  setCurrentFolderId(id);
                  setIsEditorOpen(false);
                }
              } else {
                setCurrentFolderId(null);
                setIsEditorOpen(false);
              }
            }}
            onSelectChildNote={openNoteInEditor}
            onCreateChildNote={onCreateChildNote}
            onAttachAsset={onAttachAsset}
            onDeleteAsset={onDeleteAsset}
            onSaveAnnotation={onSaveAnnotation}
            onDeleteNote={onDeleteItem ? (id) => {
              onDeleteItem(id);
              handleBackFromEditor();
            } : undefined}
            onTogglePin={onTogglePin}
            onMoveNote={onMoveItem}
            onRestoreNote={onRestoreItem}
            isMobile={true}
          />
        </div>

        {/* Overflow Action Sheet Modal inside editor if triggered */}
        {actionSheetItem && (
          <MobileActionSheet
            item={actionSheetItem}
            onClose={() => setActionSheetItem(null)}
            onTogglePin={onTogglePin}
            onRenameFolder={onRenameFolder}
            onMoveItem={onMoveItem}
            onDeleteItem={(id) => {
              onDeleteItem?.(id);
              handleBackFromEditor();
            }}
          />
        )}
      </div>
    );
  }

  // Folder context
  const currentFolder = currentFolderId ? cleanItems.find(i => i.id === currentFolderId) : null;
  const subfoldersInCurrent = cleanItems.filter(i => i.kind === 'folder' && i.parentId === currentFolderId && !i.isDeleted);
  const notesInCurrent = cleanItems.filter(i => i.kind === 'note' && i.parentId === currentFolderId && !i.isDeleted);

  return (
    <div className="android-fullscreen-app" style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)', position: 'relative', overflow: 'hidden' }}>
      {/* Top 56px App Bar */}
      <header
        style={{
          height: '56px',
          padding: '0 14px',
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          {activeTab === 'library' && currentFolderId ? (
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              style={{ width: '40px', height: '40px' }}
              onClick={() => setCurrentFolderId(currentFolder?.parentId ?? null)}
              aria-label="Back to parent folder"
            >
              <IconBack size={18} />
            </button>
          ) : (
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--lime-primary)',
                color: 'var(--text-on-lime)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <IconNote size={15} />
            </div>
          )}

          {activeTab === 'library' && currentFolder?.color && (
            <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: currentFolder.color, flexShrink: 0 }} />
          )}

          <h1 style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.02em', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {activeTab === 'library'
              ? (currentFolder?.title || 'Smart Notes')
              : activeTab === 'search'
                ? 'Search'
                : activeTab === 'recent'
                  ? 'Recent Notes'
                  : 'Trash'}
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <span
            className={`badge ${cloudSyncState === 'synced' ? 'badge-synced' : cloudSyncState === 'pending' ? 'badge-syncing' : 'badge-offline'}`}
            style={{ fontSize: '0.68rem', padding: '3px 8px' }}
          >
            <span
              className={cloudSyncState === 'pending' ? 'pulse-dot' : undefined}
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: cloudSyncState === 'synced' ? 'var(--synced)' : cloudSyncState === 'pending' ? 'var(--warning)' : 'var(--offline-text)'
              }}
            />
            {cloudSyncState === 'synced' ? 'Synced' : cloudSyncState === 'pending' ? 'Syncing' : 'Local'}
          </span>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: '40px', height: '40px' }}
            onClick={() => setIsConsistencyOpen(true)}
            aria-label="Open Consistency Tracker"
            title="Consistency Tracker"
          >
            <IconTarget size={18} color="var(--warning)" />
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: '40px', height: '40px' }}
            onClick={onOpenSettings}
            aria-label="Settings"
          >
            <IconSettings size={18} />
          </button>
        </div>
      </header>

      {/* Main Scroll Area with Safe Bottom Padding for Glass Dock + FAB */}
      <main style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 110px 16px' }}>
        {/* SCREEN 1: LIBRARY */}
        {activeTab === 'library' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {!currentFolderId && (
              <>
                {/* Hero Vault Card */}
                <section
                  className="paper-highlight"
                  style={{
                    background: 'var(--card-dark-accent)',
                    color: 'var(--card-dark-text)',
                    borderRadius: 'var(--radius-card)',
                    padding: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    <div>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#96A89A' }}>
                        Local Vault
                      </span>
                      <div className="tabular-nums" style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '2px' }}>
                        {activeNotes.length} Notes · {activeFolders.length} Folders
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsConsistencyOpen(true)}
                      style={{
                        border: 'none',
                        padding: '5px 10px',
                        borderRadius: 'var(--radius-pill)',
                        background: 'rgba(245, 158, 11, 0.16)',
                        color: '#FBBF24',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        cursor: 'pointer'
                      }}
                    >
                      <IconFlame size={13} color="#FBBF24" />
                      <span className="tabular-nums">{consistencyStreak}d Streak</span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.74rem', color: '#B9F32A', fontWeight: 600 }}>
                      <IconCheckCircle size={14} color="#B9F32A" />
                      <span>{cloudSyncState === 'synced' ? 'Saved locally · Cloud Synced' : 'Saved on this device'}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsGitHubOpen(true)}
                      style={{
                        border: '1px solid rgba(255,255,255,0.15)',
                        background: 'rgba(255,255,255,0.06)',
                        color: '#F4F7F4',
                        padding: '4px 10px',
                        borderRadius: 'var(--radius-pill)',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        cursor: 'pointer'
                      }}
                    >
                      <IconKey size={12} color="#B9F32A" />
                      <span>GitHub Vault ({githubCredentials.length})</span>
                    </button>
                  </div>
                </section>

                {/* Horizontal Pinned Notes Carousel */}
                {pinnedNotes.length > 0 && (
                  <section style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <h2 style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>Pinned Notes</h2>
                      <span className="tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{pinnedNotes.length} pinned</span>
                    </div>
                    <div className="no-scrollbar" style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '4px' }}>
                      {pinnedNotes.map(p => (
                        <article
                          key={p.id}
                          style={{
                            width: '220px',
                            flexShrink: 0,
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--accent-soft-border)',
                            borderRadius: 'var(--radius-card)',
                            padding: '14px',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: '8px'
                          }}
                          onClick={() => openNoteInEditor(p.id)}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px' }}>
                            <h3 style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {p.title || 'Untitled Note'}
                            </h3>
                            <IconPin size={13} color="var(--accent-text)" />
                          </div>
                          <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {p.plainText || 'No content yet...'}
                          </p>
                          <span className="tabular-nums" style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                            {formatShortDate(p.updatedAt)}
                          </span>
                        </article>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}

            {/* Folders Section */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                  {currentFolderId ? 'Subfolders' : 'Folders'}
                </h2>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onCreateFolder(currentFolderId)}
                  style={{ minHeight: '34px', padding: '0 12px', fontSize: '0.74rem' }}
                >
                  <IconFolderPlus size={14} color="var(--accent-text)" />
                  Folder
                </button>
              </div>

              {subfoldersInCurrent.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', padding: '12px 14px', borderRadius: 'var(--radius-card)', background: 'var(--bg-surface)', border: '1px dashed var(--border-medium)' }}>
                  {currentFolderId ? 'No subfolders inside this folder.' : 'No root folders created yet.'}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {subfoldersInCurrent.map(f => {
                    const fColor = f.color || '#34D399';
                    const childNoteCount = cleanItems.filter(i => i.parentId === f.id && i.kind === 'note' && !i.isDeleted).length;
                    const childFolderCount = cleanItems.filter(i => i.parentId === f.id && i.kind === 'folder' && !i.isDeleted).length;
                    return (
                      <div
                        key={f.id}
                        style={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-card)',
                          padding: '10px 8px 10px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          cursor: 'pointer'
                        }}
                        onClick={() => setCurrentFolderId(f.id)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                          <div
                            style={{
                              width: '38px',
                              height: '38px',
                              borderRadius: 'var(--radius-sm)',
                              background: `${fColor}22`,
                              color: fColor,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}
                          >
                            <IconFolder size={19} color={fColor} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {f.title || 'Untitled Folder'}
                            </div>
                            <div className="tabular-nums" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '1px' }}>
                              {childNoteCount} note{childNoteCount !== 1 ? 's' : ''}
                              {childFolderCount > 0 ? ` · ${childFolderCount} folder${childFolderCount !== 1 ? 's' : ''}` : ''}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          style={{ width: '40px', height: '40px' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActionSheetItem(f);
                          }}
                          aria-label="Folder options"
                        >
                          <IconMore size={18} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Notes Section */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                  {currentFolderId ? 'Notes in Folder' : 'Root Notes'}
                </h2>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onCreateNote(currentFolderId)}
                  style={{ minHeight: '34px', padding: '0 12px', fontSize: '0.74rem' }}
                >
                  <IconFilePlus size={14} color="var(--accent-text)" />
                  Note
                </button>
              </div>

              {notesInCurrent.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', padding: '16px', borderRadius: 'var(--radius-card)', background: 'var(--bg-surface)', border: '1px dashed var(--border-medium)', textAlign: 'center' }}>
                  No notes at this level. Tap <strong>+</strong> below to create a note.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {notesInCurrent.map(note => {
                    const isSubnote = isNoteChildOfNote(note);
                    const docsCount = note.assetIds?.length || 0;
                    return (
                      <article
                        key={note.id}
                        style={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-card)',
                          padding: '14px',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px'
                        }}
                        onClick={() => openNoteInEditor(note.id)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
                            <h3 style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {note.title || 'Untitled Note'}
                            </h3>
                            {note.isPinned && <IconPin size={13} color="var(--accent-text)" />}
                          </div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            style={{ width: '36px', height: '36px', margin: '-6px -6px -6px 0' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActionSheetItem(note);
                            }}
                            aria-label="Note options"
                          >
                            <IconMore size={17} />
                          </button>
                        </div>

                        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {note.plainText?.slice(0, 100) || 'No content yet...'}
                        </p>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px' }}>
                          <span className="tabular-nums" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                            {formatShortDate(note.updatedAt)}
                          </span>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            {isSubnote && <span className="badge badge-lime">Sub-note</span>}
                            {docsCount > 0 && <span className="badge">{docsCount} doc{docsCount > 1 ? 's' : ''}</span>}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* SCREEN 2: SEARCH */}
        {activeTab === 'search' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <span style={{ position: 'absolute', left: '14px', color: 'var(--text-secondary)', display: 'flex' }}>
                <IconSearch size={16} />
              </span>
              <input
                type="text"
                autoFocus
                className="input"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search notes, folders, or prompts..."
                spellCheck={false}
                autoCorrect="off"
                style={{ paddingLeft: '40px', borderRadius: 'var(--radius-pill)', background: 'var(--bg-surface)', minHeight: '44px' }}
              />
            </div>

            {searchQuery.trim() ? (
              (() => {
                const q = searchQuery.toLowerCase();
                const folderMatches = activeFolders.filter(f => (f.title || '').toLowerCase().includes(q));
                const noteMatches = activeNotes.filter(
                  n => (n.title || '').toLowerCase().includes(q) || (n.plainText || '').toLowerCase().includes(q)
                );

                if (folderMatches.length === 0 && noteMatches.length === 0) {
                  return (
                    <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      No folders or notes match "{searchQuery}".
                    </div>
                  );
                }

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {folderMatches.map(f => (
                      <div
                        key={f.id}
                        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                        onClick={() => {
                          setCurrentFolderId(f.id);
                          setActiveTab('library');
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <IconFolder size={17} color={f.color || '#34D399'} />
                          <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{f.title}</span>
                        </div>
                        <IconChevronRight size={15} color="var(--text-secondary)" />
                      </div>
                    ))}
                    {noteMatches.map(n => (
                      <div
                        key={n.id}
                        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', padding: '14px', cursor: 'pointer' }}
                        onClick={() => openNoteInEditor(n.id)}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>{n.title || 'Untitled Note'}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                          {n.plainText?.slice(0, 100) || 'No content'}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
                Type keywords to search across all {activeNotes.length} notes and {activeFolders.length} folders.
              </div>
            )}
          </div>
        )}

        {/* SCREEN 3: RECENT */}
        {activeTab === 'recent' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {recentNotes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-secondary)' }}>No recent notes yet.</div>
            ) : (
              recentNotes.map(n => (
                <article
                  key={n.id}
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-card)',
                    padding: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                  onClick={() => openNoteInEditor(n.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {n.title || 'Untitled Note'}
                      </span>
                      {n.isPinned && <IconPin size={13} color="var(--accent-text)" />}
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: '36px', height: '36px', margin: '-6px -6px -6px 0' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActionSheetItem(n);
                      }}
                      aria-label="Note options"
                    >
                      <IconMore size={17} />
                    </button>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {n.plainText?.slice(0, 90) || 'No content yet...'}
                  </div>
                  <div className="tabular-nums" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Edited {formatShortDateTime(n.updatedAt)}
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {/* SCREEN 4: TRASH */}
        {activeTab === 'trash' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {trashedItems.length > 0 && onEmptyTrash && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-card)',
                  background: 'var(--danger-bg)',
                  border: '1px solid var(--danger-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px'
                }}
              >
                <span className="tabular-nums" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--danger-text)' }}>
                  {trashedItems.length} deleted item{trashedItems.length !== 1 ? 's' : ''}
                </span>
                <button type="button" className="btn btn-sm btn-danger" onClick={onEmptyTrash}>
                  Empty Trash
                </button>
              </div>
            )}

            {trashedItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-secondary)' }}>
                <IconTrash size={28} style={{ margin: '0 auto 10px auto', opacity: 0.4 }} />
                <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>Trash is empty</div>
                <div style={{ fontSize: '0.78rem', marginTop: '4px' }}>Deleted notes and folders will appear here.</div>
              </div>
            ) : (
              trashedItems.map(item => (
                <article
                  key={item.id}
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-card)',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                        {item.kind === 'folder' && <IconFolder size={15} color={item.color || '#34D399'} />}
                        <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.title || 'Untitled'}
                        </span>
                      </div>
                      <span className="tabular-nums" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', flexShrink: 0 }}>
                        {formatShortDate(item.updatedAt)}
                      </span>
                    </div>
                    {item.kind === 'note' && (
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '4px 0 0 0', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {item.plainText?.slice(0, 90) || 'No content...'}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
                    {onRestoreItem && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ flex: 1, minHeight: '40px', color: 'var(--accent-text)' }}
                        onClick={() => onRestoreItem(item.id)}
                      >
                        <IconRestore size={14} />
                        Restore
                      </button>
                    )}
                    {onPermanentDeleteItem && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        style={{ flex: 1, minHeight: '40px' }}
                        onClick={() => onPermanentDeleteItem(item.id)}
                      >
                        <IconTrash size={14} />
                        Delete Forever
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </main>

      {/* FLOATING BOTTOM GLASS DOCK + SIDE-BY-SIDE LIME + FAB (Zero overlap!) */}
      <div
        style={{
          position: 'fixed',
          bottom: '14px',
          left: '14px',
          right: '14px',
          zIndex: 900,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          pointerEvents: 'none'
        }}
      >
        <nav
          aria-label="Mobile navigation"
          className="paper-highlight"
          style={{
            flex: 1,
            height: '62px',
            padding: '0 8px',
            background: 'var(--bg-surface-glass)',
            backdropFilter: 'blur(16px)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-pill)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-around',
            pointerEvents: 'auto'
          }}
        >
          {[
            { id: 'library', label: 'Library', icon: <IconFolder size={17} /> },
            { id: 'search', label: 'Search', icon: <IconSearch size={17} /> },
            { id: 'recent', label: 'Recent', icon: <IconClock size={17} /> },
            { id: 'trash', label: 'Trash', icon: <IconTrash size={17} />, count: trashedItems.length }
          ].map(dock => {
            const isActive = activeTab === dock.id;
            return (
              <button
                key={dock.id}
                type="button"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: isActive ? 'var(--accent-text)' : 'var(--text-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '3px',
                  fontSize: '0.68rem',
                  fontWeight: isActive ? 700 : 500,
                  cursor: 'pointer',
                  minWidth: '52px',
                  minHeight: '44px',
                  position: 'relative'
                }}
                onClick={() => setActiveTab(dock.id as any)}
              >
                {dock.icon}
                <span>{dock.label}</span>
                {dock.count !== undefined && dock.count > 0 && (
                  <span
                    className="tabular-nums"
                    style={{
                      position: 'absolute',
                      top: '4px',
                      right: '6px',
                      minWidth: '15px',
                      height: '15px',
                      padding: '0 4px',
                      borderRadius: '999px',
                      background: 'var(--danger-bg)',
                      color: 'var(--danger-text)',
                      fontSize: '0.62rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {dock.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="btn-primary paper-highlight"
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
            pointerEvents: 'auto'
          }}
          onClick={() => onCreateNote(currentFolderId)}
          aria-label="Create New Note"
        >
          <IconPlus size={24} />
        </button>
      </div>

      {/* Action Bottom Sheet for Folder / Note options */}
      {actionSheetItem && (
        <MobileActionSheet
          item={actionSheetItem}
          onClose={() => setActionSheetItem(null)}
          onTogglePin={onTogglePin}
          onRenameFolder={onRenameFolder}
          onMoveItem={onMoveItem}
          onDeleteItem={onDeleteItem}
        />
      )}
    </div>
  );
};

interface MobileActionSheetProps {
  item: Item;
  onClose: () => void;
  onTogglePin?: (id: string) => void;
  onRenameFolder?: (id: string) => void;
  onMoveItem?: (id: string) => void;
  onDeleteItem?: (id: string) => void;
}

const MobileActionSheet: React.FC<MobileActionSheetProps> = ({
  item,
  onClose,
  onTogglePin,
  onRenameFolder,
  onMoveItem,
  onDeleteItem
}) => {
  const isFolder = item.kind === 'folder';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--bg-backdrop)',
        backdropFilter: 'blur(4px)',
        zIndex: 2500,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center'
      }}
      onClick={onClose}
    >
      <div
        className="modal-shadow"
        style={{
          width: '100%',
          maxWidth: '520px',
          background: 'var(--bg-surface)',
          borderTopLeftRadius: 'var(--radius-card-lg)',
          borderTopRightRadius: 'var(--radius-card-lg)',
          borderTop: '1px solid var(--border-subtle)',
          padding: '16px 18px 28px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '10px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            {isFolder ? <IconFolder size={17} color={item.color || '#34D399'} /> : <IconNote size={17} color="var(--accent-text)" />}
            <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.title || (isFolder ? 'Untitled Folder' : 'Untitled Note')}
            </span>
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
            <IconClose size={16} />
          </button>
        </div>

        {!isFolder && onTogglePin && (
          <button
            type="button"
            className="btn"
            style={{ justifyContent: 'flex-start', minHeight: '44px' }}
            onClick={() => { onTogglePin(item.id); onClose(); }}
          >
            <IconPin size={16} color={item.isPinned ? 'var(--accent-text)' : 'currentColor'} />
            <span>{item.isPinned ? 'Unpin Note' : 'Pin Note'}</span>
          </button>
        )}

        {isFolder && onRenameFolder && (
          <button
            type="button"
            className="btn"
            style={{ justifyContent: 'flex-start', minHeight: '44px' }}
            onClick={() => { onRenameFolder(item.id); onClose(); }}
          >
            <IconSliders size={16} />
            <span>Rename & Customize Color</span>
          </button>
        )}

        {onMoveItem && (
          <button
            type="button"
            className="btn"
            style={{ justifyContent: 'flex-start', minHeight: '44px' }}
            onClick={() => { onMoveItem(item.id); onClose(); }}
          >
            <IconFolderInput size={16} />
            <span>Move to Folder</span>
          </button>
        )}

        {onDeleteItem && (
          <button
            type="button"
            className="btn btn-danger"
            style={{ justifyContent: 'flex-start', minHeight: '44px' }}
            onClick={() => { onDeleteItem(item.id); onClose(); }}
          >
            <IconTrash size={16} />
            <span>Move to Trash</span>
          </button>
        )}
      </div>
    </div>
  );
};
