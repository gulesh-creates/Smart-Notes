import React, { useState, useEffect } from 'react';
import { Item } from '@smartnotes/shared';
import { IconFolderInput, IconClose } from '../icons/Icons';
import { FolderLocationSelector } from '../common/FolderLocationSelector';

export interface MoveItemModalProps {
  isOpen: boolean;
  movingItemId: string | null;
  items: Item[];
  onClose: () => void;
  onConfirmMove: (itemId: string, targetParentId: string | null) => void;
}

export const MoveItemModal: React.FC<MoveItemModalProps> = ({
  isOpen,
  movingItemId,
  items,
  onClose,
  onConfirmMove
}) => {
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && movingItemId) {
      const moving = items.find(i => i.id === movingItemId);
      setSelectedParentId(moving?.parentId || null);
    }
  }, [isOpen, movingItemId, items]);

  if (!isOpen || !movingItemId) return null;

  const movingItem = items.find(i => i.id === movingItemId);
  if (!movingItem) return null;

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
        aria-labelledby="move-modal-title"
        className="modal-card modal-shadow"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
          width: '100%',
          maxWidth: '500px',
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
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--accent-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <IconFolderInput size={19} />
            </div>
            <div>
              <h2 id="move-modal-title" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                Move Item
              </h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
                Select a destination for "{movingItem.title || 'Untitled'}" (cycle-protected).
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
            <IconClose size={16} />
          </button>
        </header>

        {/* Scrollable Hierarchical Destination Picker */}
        <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1 }}>
          <FolderLocationSelector
            items={items}
            selectedFolderId={selectedParentId}
            onSelectFolderId={setSelectedParentId}
            excludeId={movingItemId}
            label="Destination Folder"
          />
        </div>

        {/* Footer */}
        <footer
          style={{
            padding: '12px 22px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '8px',
            background: 'var(--bg-surface)',
            flexShrink: 0
          }}
        >
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ minHeight: '36px', padding: '0 16px' }}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ minHeight: '36px', padding: '0 18px' }}
            onClick={() => onConfirmMove(movingItemId, selectedParentId)}
          >
            Move Here
          </button>
        </footer>
      </section>
    </div>
  );
};
