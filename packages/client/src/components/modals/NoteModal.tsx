import React, { useState, useEffect, useRef } from 'react';
import { Item } from '@smartnotes/shared';
import { IconFilePlus, IconClose } from '../icons/Icons';
import { FolderLocationSelector } from '../common/FolderLocationSelector';

export interface NoteModalProps {
  isOpen: boolean;
  defaultParentId?: string | null;
  items: Item[];
  onClose: () => void;
  onSubmit: (data: { title: string; parentId: string | null }) => void;
}

export const NoteModal: React.FC<NoteModalProps> = ({
  isOpen,
  defaultParentId = null,
  items,
  onClose,
  onSubmit
}) => {
  const [title, setTitle] = useState('');
  const [selectedParentId, setSelectedParentId] = useState<string | null>(defaultParentId);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setSelectedParentId(defaultParentId);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen, defaultParentId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || 'Untitled Note';
    onSubmit({
      title: cleanTitle,
      parentId: selectedParentId
    });
    onClose();
  };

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
        aria-labelledby="note-modal-title"
        className="modal-card modal-shadow"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
          width: '100%',
          maxWidth: '500px',
          maxHeight: '90vh',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <header
          style={{
            padding: '16px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <IconFilePlus size={19} color="var(--accent-text)" />
            </div>
            <div>
              <h2 id="note-modal-title" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                Create New Note
              </h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
                Enter a title and choose where to store this note.
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
            <IconClose size={16} />
          </button>
        </header>

        {/* Scrollable Body */}
        <form id="note-modal-form" onSubmit={handleSubmit} style={{ flex: 1, overflowY: 'auto', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="note-modal-input" style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-main)' }}>
              Note Title
            </label>
            <input
              id="note-modal-input"
              ref={inputRef}
              type="text"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Project Specs, Engineering Notes, Prompts..."
            />
          </div>

          <FolderLocationSelector
            items={items}
            selectedFolderId={selectedParentId}
            onSelectFolderId={setSelectedParentId}
            label="Destination Location"
          />
        </form>

        {/* Footer */}
        <footer
          style={{
            padding: '12px 22px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '8px',
            flexShrink: 0
          }}
        >
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ minHeight: '36px', padding: '0 16px' }}>
            Cancel
          </button>
          <button type="submit" form="note-modal-form" className="btn btn-primary btn-sm" style={{ minHeight: '36px', padding: '0 18px' }}>
            Create Note
          </button>
        </footer>
      </section>
    </div>
  );
};
