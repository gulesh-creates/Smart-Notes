import React from 'react';
import { Item, getDescendantIds } from '@smartnotes/shared';
import { IconTrash, IconClose } from '../icons/Icons';

export interface ConfirmDeleteModalProps {
  isOpen: boolean;
  mode?: 'trash' | 'permanent' | 'empty-trash';
  itemToDelete: Item | null;
  items: Item[];
  trashedCount?: number;
  onClose: () => void;
  onConfirmDelete: (itemId: string) => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  mode = 'trash',
  itemToDelete,
  items,
  trashedCount = 0,
  onClose,
  onConfirmDelete
}) => {
  if (!isOpen) return null;
  if (mode !== 'empty-trash' && !itemToDelete) return null;

  const isFolder = itemToDelete?.kind === 'folder';
  const descendantIds = itemToDelete ? getDescendantIds(items, itemToDelete.id) : new Set<string>();
  const totalItemsCount = 1 + descendantIds.size;

  const handleConfirm = () => {
    onConfirmDelete(itemToDelete?.id || '__empty_trash__');
    onClose();
  };

  const modalTitle =
    mode === 'empty-trash'
      ? 'Empty Trash?'
      : mode === 'permanent'
        ? `Delete ${isFolder ? 'Folder' : 'Note'} Forever?`
        : isFolder
          ? 'Move Folder to Trash?'
          : 'Move Note to Trash?';

  const confirmLabel =
    mode === 'empty-trash'
      ? `Empty Trash (${trashedCount})`
      : mode === 'permanent'
        ? 'Delete Forever'
        : 'Move to Trash';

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
        className="modal-card modal-shadow"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
          width: '100%',
          maxWidth: '460px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--danger-bg)',
                  color: 'var(--danger-text)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <IconTrash size={19} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                  {modalTitle}
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '4px 0 0 0', lineHeight: 1.45 }}>
                  {mode === 'empty-trash' ? (
                    <>All <strong>{trashedCount}</strong> item{trashedCount !== 1 ? 's' : ''} in Trash will be permanently deleted from local storage and cloud.</>
                  ) : mode === 'permanent' ? (
                    <><strong>"{itemToDelete?.title || 'Untitled'}"</strong> will be permanently erased and cannot be restored.</>
                  ) : (
                    <>Move <strong>"{itemToDelete?.title || (isFolder ? 'Untitled Folder' : 'Untitled Note')}"</strong> to Trash?</>
                  )}
                </p>
              </div>
            </div>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
              <IconClose size={16} />
            </button>
          </div>

          {mode !== 'empty-trash' && descendantIds.size > 0 && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--danger-bg)',
                border: '1px solid var(--danger-border)',
                fontSize: '0.78rem',
                color: 'var(--danger-text)',
                lineHeight: 1.45
              }}
            >
              <strong>Included nested items:</strong> This {isFolder ? 'folder' : 'note'} contains{' '}
              <strong>{descendantIds.size}</strong> child {descendantIds.size === 1 ? 'item' : 'items'} ({totalItemsCount} total).
            </div>
          )}

          {mode === 'trash' && (
            <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0 }}>
              Items in Trash can be restored anytime or permanently deleted.
            </p>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
            <button type="button" className="btn btn-sm" onClick={onClose} style={{ minHeight: '36px', padding: '0 16px' }}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              style={{ minHeight: '36px', padding: '0 16px', fontWeight: 600 }}
              onClick={handleConfirm}
            >
              <IconTrash size={14} />
              {confirmLabel}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
