import React, { useState } from 'react';
import { IconClose, IconPower, IconSync } from '../icons/Icons';

export interface ExitConfirmModalProps {
  isOpen: boolean;
  cloudSyncState: 'synced' | 'pending' | 'offline' | 'conflict' | 'error';
  onClose: () => void;
  onExit?: () => void;
}

export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  isOpen,
  cloudSyncState,
  onClose,
  onExit
}) => {
  const [closeAttempted, setCloseAttempted] = useState(false);

  if (!isOpen) return null;

  const handleExit = () => {
    if (onExit) {
      onExit();
      return;
    }

    if ((window as any).electronAPI?.quitApp) {
      (window as any).electronAPI.quitApp();
      return;
    }

    try {
      window.close();
      setCloseAttempted(true);
    } catch {
      setCloseAttempted(true);
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--bg-backdrop)',
        backdropFilter: 'blur(6px)',
        zIndex: 2600,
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
        aria-labelledby="exit-modal-title"
        className="modal-card modal-shadow"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
          width: '100%',
          maxWidth: '440px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: 'var(--radius-sm)',
                  background: cloudSyncState === 'pending' ? 'var(--warning-bg)' : 'var(--synced-bg)',
                  color: cloudSyncState === 'pending' ? 'var(--warning-text)' : 'var(--synced-text)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <IconPower size={19} />
              </div>
              <div>
                <h2 id="exit-modal-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  Quit Smart Notes?
                </h2>
                <p style={{ margin: '3px 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {cloudSyncState === 'pending'
                    ? 'Cloud sync is still flushing recent edits...'
                    : cloudSyncState === 'offline'
                      ? 'All local changes and tracker logs are saved on this device.'
                      : 'All local changes and consistency logs are synced to cloud.'}
                </p>
              </div>
            </div>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
              <IconClose size={16} />
            </button>
          </div>

          <div
            style={{
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.78rem',
              color: 'var(--text-secondary)'
            }}
          >
            <IconSync size={14} color={cloudSyncState === 'pending' ? 'var(--warning)' : 'var(--synced)'} />
            <span>
              {cloudSyncState === 'pending'
                ? 'Wait a moment if you want cloud confirmation before closing.'
                : 'IndexedDB vault clean · Safe to close anytime.'}
            </span>
          </div>

          {closeAttempted && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--accent-soft-bg)',
                border: '1px solid var(--accent-soft-border)',
                color: 'var(--accent-text)',
                fontSize: '0.78rem'
              }}
            >
              Browser security prevented auto-closing the tab. You can safely close this tab now.
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ minHeight: '36px', padding: '0 16px' }}>
              Stay
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleExit} style={{ minHeight: '36px', padding: '0 18px' }}>
              Quit App
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
