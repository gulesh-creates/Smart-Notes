import React from 'react';
import { SyncConflict, Item, mergeConflictingNotes } from '@smartnotes/shared';
import { formatShortDateTime } from '../../utils/dateFormat';
import { IconConflict, IconClose } from '../icons/Icons';

export interface ConflictModalProps {
  conflict: SyncConflict | null;
  onResolve: (resolvedItem: Item) => void;
  onDismiss: () => void;
}

export const ConflictModal: React.FC<ConflictModalProps> = ({
  conflict,
  onResolve,
  onDismiss
}) => {
  if (!conflict) return null;

  const { clientItem, serverItem } = conflict;

  const handleKeepClient = () => {
    onResolve({
      ...clientItem,
      version: Math.max(clientItem.version, serverItem.version) + 1,
      updatedAt: Date.now()
    });
  };

  const handleKeepServer = () => {
    onResolve(serverItem);
  };

  const handleMergeBoth = () => {
    const merged = mergeConflictingNotes(clientItem, serverItem);
    onResolve(merged);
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
      onClick={onDismiss}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflict-modal-title"
        className="modal-card modal-shadow"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
          width: '100%',
          maxWidth: '720px',
          maxHeight: '90vh',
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
                background: 'var(--warning-bg)',
                color: 'var(--warning-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <IconConflict size={19} />
            </div>
            <div>
              <h2 id="conflict-modal-title" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                Resolve Sync Conflict — "{clientItem.title || 'Untitled Note'}"
              </h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
                Edited offline on two devices before synchronizing.
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onDismiss} aria-label="Close">
            <IconClose size={16} />
          </button>
        </header>

        {/* Diff Comparison Body */}
        <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '14px' }}>
            {/* Local Version */}
            <div
              style={{
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--accent-soft-border)',
                borderRadius: 'var(--radius-card)',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--accent-text)' }}>
                  This Device (Local)
                </span>
                <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                  v{clientItem.version} · {formatShortDateTime(clientItem.updatedAt)}
                </span>
              </div>
              <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-main)' }}>
                {clientItem.title || 'Untitled Note'}
              </div>
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-code)',
                  border: '1px solid var(--border-subtle)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.76rem',
                  color: 'var(--text-main)',
                  maxHeight: '160px',
                  overflowY: 'auto',
                  lineHeight: 1.5
                }}
                dangerouslySetInnerHTML={{ __html: clientItem.contentHtml || '<em>Empty note</em>' }}
              />
            </div>

            {/* Cloud Version */}
            <div
              style={{
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-card)',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--info)' }}>
                  Cloud Version
                </span>
                <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                  v{serverItem.version} · {formatShortDateTime(serverItem.updatedAt)}
                </span>
              </div>
              <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-main)' }}>
                {serverItem.title || 'Untitled Note'}
              </div>
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-code)',
                  border: '1px solid var(--border-subtle)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.76rem',
                  color: 'var(--text-main)',
                  maxHeight: '160px',
                  overflowY: 'auto',
                  lineHeight: 1.5
                }}
                dangerouslySetInnerHTML={{ __html: serverItem.contentHtml || '<em>Empty note</em>' }}
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <footer
          style={{
            padding: '12px 22px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '8px',
            flexWrap: 'wrap',
            background: 'var(--bg-surface)',
            flexShrink: 0
          }}
        >
          <button type="button" className="btn btn-sm" onClick={handleKeepClient} style={{ minHeight: '36px', padding: '0 14px' }}>
            Keep Local
          </button>
          <button type="button" className="btn btn-sm" onClick={handleKeepServer} style={{ minHeight: '36px', padding: '0 14px' }}>
            Keep Cloud
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleMergeBoth} style={{ minHeight: '36px', padding: '0 18px' }}>
            Merge Both
          </button>
        </footer>
      </section>
    </div>
  );
};
