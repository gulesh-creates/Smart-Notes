import React, { useState } from 'react';
import { UserAccount } from '@smartnotes/shared';
import {
  IconSettings,
  IconSun,
  IconMoon,
  IconMonitor,
  IconExport,
  IconClose,
  IconTrash
} from '../icons/Icons';
import { exportLibraryToZip, inspectZipBackupForRestore, applyRestoreFromZip, RestorePreview } from '../../export/archiveEngine';
import { dbClearAllData, dbGetAllItems, dbDeleteItem } from '../../storage/db';
import { isSampleOrPrototypeItem } from '../../sampleData';

export interface SyncSettingsModalProps {
  isOpen: boolean;
  currentUser: UserAccount | null;
  currentTheme: 'light' | 'dark' | 'system';
  stats: { notesCount: number; foldersCount: number; assetsCount: number };
  onClose: () => void;
  onThemeChange: (theme: 'light' | 'dark' | 'system') => void;
  onGoogleLogin: () => Promise<void>;
  onLogout: () => void;
  onRefreshData: () => void;
  onShowToast: (msg: string) => void;
  onOpenMobilePreview?: () => void;
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({
  isOpen,
  currentUser,
  currentTheme,
  stats,
  onClose,
  onThemeChange,
  onGoogleLogin,
  onLogout,
  onRefreshData,
  onShowToast,
  onOpenMobilePreview
}) => {
  const [activeTab, setActiveTab] = useState<'account' | 'appearance' | 'backup'>('account');

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [exportProgress, setExportProgress] = useState<{ percent: number; msg: string } | null>(null);
  const [restorePreview, setRestorePreview] = useState<RestorePreview | null>(null);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [backupError, setBackupError] = useState('');

  // Inline danger confirmation state (replaces window.confirm)
  const [pendingDangerAction, setPendingDangerAction] = useState<'purge' | 'reset' | null>(null);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await onGoogleLogin();
      onShowToast('Signed in successfully with Google');
    } catch (err: any) {
      setAuthError(err.message || 'Google sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    await onLogout();
  };

  const handleExport = async () => {
    setBackupError('');
    try {
      const { blob, filename } = await exportLibraryToZip((pct, msg) => {
        setExportProgress({ percent: pct, msg });
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      onShowToast(`Exported ${filename}`);
      setTimeout(() => setExportProgress(null), 2000);
    } catch (err: any) {
      setExportProgress(null);
      setBackupError('Export failed: ' + err.message);
    }
  };

  const handleRestoreFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBackupError('');
    setRestoreFile(file);
    const preview = await inspectZipBackupForRestore(file);
    setRestorePreview(preview);
    e.target.value = '';
  };

  const handleApplyRestore = async () => {
    if (!restoreFile || !restorePreview?.manifest) return;
    setRestoreLoading(true);
    setBackupError('');
    try {
      await applyRestoreFromZip(restoreFile, restorePreview.manifest, (pct, msg) => {
        setExportProgress({ percent: pct, msg });
      });
      setRestorePreview(null);
      setRestoreFile(null);
      setExportProgress(null);
      onRefreshData();
      onShowToast('Library restored successfully');
    } catch (err: any) {
      setExportProgress(null);
      setBackupError('Restore failed: ' + err.message);
    } finally {
      setRestoreLoading(false);
    }
  };

  const executeDangerAction = async () => {
    if (pendingDangerAction === 'purge') {
      const all = await dbGetAllItems(true);
      const toDelete = all.filter(i => isSampleOrPrototypeItem(i));
      for (const item of toDelete) {
        await dbDeleteItem(item.id);
      }
      onRefreshData();
      onShowToast(`Purged ${toDelete.length} demo/sample items`);
      setPendingDangerAction(null);
    } else if (pendingDangerAction === 'reset') {
      await dbClearAllData();
      onRefreshData();
      onShowToast('All local vault data cleared');
      setPendingDangerAction(null);
      onClose();
    }
  };

  const userInitials = currentUser?.displayName
    ? currentUser.displayName
        .split(' ')
        .map(p => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'SN';

  return (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--bg-backdrop)',
        backdropFilter: 'blur(6px)',
        zIndex: 2500,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="modal-card modal-shadow"
        style={{
          width: '100%',
          maxWidth: '640px',
          maxHeight: '90vh',
          background: 'var(--bg-surface)',
          borderRadius: 'var(--radius-card)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <header style={{ padding: '16px 22px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--accent-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <IconSettings size={19} />
            </div>
            <div>
              <h2 id="settings-modal-title" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                Workspace Settings
              </h2>
              <div className="tabular-nums" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {stats.notesCount} note{stats.notesCount !== 1 ? 's' : ''} · {stats.foldersCount} folder{stats.foldersCount !== 1 ? 's' : ''} · {stats.assetsCount} doc{stats.assetsCount !== 1 ? 's' : ''}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
            <IconClose size={16} />
          </button>
        </header>

        {/* Segmented Tabs Bar */}
        <div
          className="settings-modal-tabs no-scrollbar"
          style={{
            padding: '10px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-canvas)',
            overflowX: 'auto',
            flexShrink: 0
          }}
        >
          <div
            role="tablist"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '3px',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              gap: '4px'
            }}
          >
            {[
              { id: 'account', label: 'Cloud Account' },
              { id: 'appearance', label: 'Appearance' },
              { id: 'backup', label: 'Backup & Data' }
            ].map(tab => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 'var(--radius-pill)',
                    border: 'none',
                    background: isActive ? 'var(--lime-primary)' : 'transparent',
                    color: isActive ? 'var(--text-on-lime)' : 'var(--text-secondary)',
                    fontSize: '0.76rem',
                    fontWeight: isActive ? 700 : 500,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all var(--transition-fast)'
                  }}
                  onClick={() => {
                    setActiveTab(tab.id as any);
                    setPendingDangerAction(null);
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Tab Body */}
        <div style={{ padding: '20px 22px', overflowY: 'auto', flex: 1 }}>
          {/* TAB 1: CLOUD ACCOUNT */}
          {activeTab === 'account' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {currentUser ? (
                <div
                  style={{
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-card)',
                    padding: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '50%',
                          background: 'var(--accent-soft-bg)',
                          color: 'var(--accent-text)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          flexShrink: 0
                        }}
                      >
                        {userInitials}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-main)' }}>{currentUser.displayName || 'Authorized User'}</span>
                          <span className="badge badge-synced">Authorized</span>
                        </div>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {currentUser.email}
                        </div>
                      </div>
                    </div>
                    <button type="button" className="btn btn-sm btn-danger" onClick={handleSignOut}>
                      Sign Out
                    </button>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                    Notes, attachments, GitHub tokens, and Consistency Tracker vaults automatically sync with Firebase Cloud across your authorized devices.
                  </p>
                </div>
              ) : (
                <div
                  style={{
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-card)',
                    padding: '18px'
                  }}
                >
                  <div style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                    Secure Gmail Sign-In
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0 0 16px 0', lineHeight: 1.5 }}>
                    This workspace is restricted to authorized accounts (<strong>gulesh.patel.csit@gmail.com</strong> & <strong>gulesh788@gmail.com</strong>), sharing the same cloud backup seamlessly.
                  </p>

                  {authError && (
                    <div
                      style={{
                        background: 'var(--danger-bg)',
                        border: '1px solid var(--danger-border)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '10px 14px',
                        fontSize: '0.8rem',
                        color: 'var(--danger-text)',
                        marginBottom: '14px'
                      }}
                    >
                      {authError}
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleGoogleSignIn}
                    disabled={authLoading}
                    style={{ width: '100%', padding: '10px 18px', fontWeight: 700 }}
                  >
                    {authLoading ? 'Connecting to Google...' : 'Sign in with Google'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: APPEARANCE */}
          {activeTab === 'appearance' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '12px' }}>
                  Theme Appearance
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px' }}>
                  {/* Light Card */}
                  <button
                    type="button"
                    onClick={() => onThemeChange('light')}
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--radius-card)',
                      border: currentTheme === 'light' ? '2px solid var(--lime-primary)' : '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface-elevated)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ width: '100%', height: '54px', borderRadius: 'var(--radius-sm)', background: '#F4F6F0', border: '1px solid #E2E8DC', padding: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ width: '48%', height: '7px', borderRadius: '4px', background: '#256D1B' }} />
                      <div style={{ width: '100%', height: '24px', borderRadius: '4px', background: '#FFFFFF', border: '1px solid #E2E8DC' }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: currentTheme === 'light' ? 'var(--accent-text)' : 'var(--text-main)' }}>
                      <IconSun size={14} />
                      <span>Light {currentTheme === 'light' ? '(Active)' : ''}</span>
                    </div>
                  </button>

                  {/* Dark Card */}
                  <button
                    type="button"
                    onClick={() => onThemeChange('dark')}
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--radius-card)',
                      border: currentTheme === 'dark' ? '2px solid var(--lime-primary)' : '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface-elevated)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ width: '100%', height: '54px', borderRadius: 'var(--radius-sm)', background: '#0C110E', border: '1px solid #253028', padding: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ width: '48%', height: '7px', borderRadius: '4px', background: '#B9F32A' }} />
                      <div style={{ width: '100%', height: '24px', borderRadius: '4px', background: '#131A15', border: '1px solid #253028' }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: currentTheme === 'dark' ? 'var(--accent-text)' : 'var(--text-main)' }}>
                      <IconMoon size={14} />
                      <span>Dark {currentTheme === 'dark' ? '(Active)' : ''}</span>
                    </div>
                  </button>

                  {/* System Card */}
                  <button
                    type="button"
                    onClick={() => onThemeChange('system')}
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--radius-card)',
                      border: currentTheme === 'system' ? '2px solid var(--lime-primary)' : '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface-elevated)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ width: '100%', height: '54px', borderRadius: 'var(--radius-sm)', overflow: 'hidden', border: '1px solid var(--border-subtle)', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                      <div style={{ background: '#F4F6F0', padding: '6px' }}>
                        <div style={{ width: '80%', height: '7px', borderRadius: '4px', background: '#256D1B' }} />
                      </div>
                      <div style={{ background: '#0C110E', padding: '6px' }}>
                        <div style={{ width: '80%', height: '7px', borderRadius: '4px', background: '#B9F32A' }} />
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: currentTheme === 'system' ? 'var(--accent-text)' : 'var(--text-main)' }}>
                      <IconMonitor size={14} />
                      <span>System {currentTheme === 'system' ? '(Active)' : ''}</span>
                    </div>
                  </button>
                </div>
              </div>

              {onOpenMobilePreview && (
                <div
                  style={{
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-card)',
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-main)' }}>Android Mobile Layout Preview</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Switch desktop window temporarily to mobile touch layout.</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      onOpenMobilePreview();
                      onClose();
                    }}
                  >
                    <IconMonitor size={14} />
                    Preview Mobile
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: BACKUP & DATA */}
          {activeTab === 'backup' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {backupError && (
                <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-sm)', background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', color: 'var(--danger-text)', fontSize: '0.78rem' }}>
                  {backupError}
                </div>
              )}

              {/* Export Card */}
              <div
                style={{
                  padding: '16px',
                  borderRadius: 'var(--radius-card)',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)' }}>Full Library ZIP Export</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      Preserves folder directories, Markdown/HTML documents, prompts, and binary attachments.
                    </div>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleExport}>
                    <IconExport size={14} />
                    Export ZIP
                  </button>
                </div>
                {exportProgress && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                    <div className="tabular-nums">{exportProgress.msg} ({exportProgress.percent}%)</div>
                    <div style={{ height: '5px', background: 'var(--bg-surface)', borderRadius: '999px', marginTop: '5px', overflow: 'hidden' }}>
                      <div style={{ width: `${exportProgress.percent}%`, height: '100%', background: 'var(--synced)' }} />
                    </div>
                  </div>
                )}
              </div>

              {/* Restore Card */}
              <div
                style={{
                  padding: '16px',
                  borderRadius: 'var(--radius-card)',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)' }}>Restore from Backup ZIP</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Validates archive manifest & path safety before restoring items.
                  </div>
                </div>
                <input type="file" accept=".zip" onChange={handleRestoreFileSelected} style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }} />

                {restorePreview && (
                  <div style={{ marginTop: '4px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: '12px' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: restorePreview.isValid ? 'var(--synced-text)' : 'var(--danger-text)', marginBottom: '6px' }}>
                      {restorePreview.isValid ? 'Archive Verified Valid' : 'Archive Validation Failed'}
                    </div>
                    {restorePreview.isValid ? (
                      <>
                        <div className="tabular-nums" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                          Ready to restore {restorePreview.manifest?.items?.length || 0} items and {restorePreview.manifest?.assets?.length || 0} documents.
                        </div>
                        <button type="button" className="btn btn-sm btn-primary" onClick={handleApplyRestore} disabled={restoreLoading}>
                          {restoreLoading ? 'Applying Restore...' : 'Apply Restore'}
                        </button>
                      </>
                    ) : (
                      <div style={{ fontSize: '0.74rem', color: 'var(--danger-text)' }}>
                        {restorePreview.warnings.join('; ')}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Danger Zone (In-app Confirmation, ZERO window.confirm) */}
              <div
                style={{
                  padding: '16px',
                  borderRadius: 'var(--radius-card)',
                  background: 'var(--danger-bg)',
                  border: '1px solid var(--danger-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--danger-text)' }}>Danger Zone</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Purge leftover prototype items or wipe the local IndexedDB cache.
                  </div>
                </div>

                {pendingDangerAction ? (
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--danger-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px'
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-main)' }}>
                      {pendingDangerAction === 'purge'
                        ? 'Confirm purging all sample/prototype items from local storage and Trash?'
                        : 'Confirm wiping ALL local notes, folders, and attachments? Cloud backup remains safe unless overwritten.'}
                    </span>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button type="button" className="btn btn-sm" onClick={() => setPendingDangerAction(null)}>
                        Cancel
                      </button>
                      <button type="button" className="btn btn-sm btn-danger" onClick={executeDangerAction}>
                        Confirm {pendingDangerAction === 'purge' ? 'Purge' : 'Reset'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => setPendingDangerAction('purge')}>
                      <IconTrash size={13} />
                      Purge Demo Data
                    </button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => setPendingDangerAction('reset')}>
                      <IconTrash size={13} />
                      Reset Local Vault
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer style={{ padding: '12px 22px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', background: 'var(--bg-surface)', flexShrink: 0 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={onClose} style={{ minHeight: '36px', padding: '0 20px' }}>
            Done
          </button>
        </footer>
      </section>
    </div>
  );
};
