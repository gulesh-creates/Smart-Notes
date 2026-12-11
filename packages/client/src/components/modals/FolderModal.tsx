import React, { useState, useEffect, useRef } from 'react';
import { Item } from '@smartnotes/shared';
import { IconFolderPlus, IconFolder, IconClose, IconCheck, IconChevronRight } from '../icons/Icons';
import { FolderLocationSelector } from '../common/FolderLocationSelector';

export interface FolderColorOption {
  id: string;
  name: string;
  hex: string;
}

export const FOLDER_COLORS: FolderColorOption[] = [
  { id: 'emerald', name: 'Emerald', hex: '#34D399' },
  { id: 'lime', name: 'Electric Lime', hex: '#B9F32A' },
  { id: 'blue', name: 'Blue', hex: '#60A5FA' },
  { id: 'purple', name: 'Purple', hex: '#A78BFA' },
  { id: 'rose', name: 'Rose', hex: '#FB7185' },
  { id: 'amber', name: 'Amber', hex: '#FBBF24' },
  { id: 'green', name: 'Forest', hex: '#22C55E' },
  { id: 'sky', name: 'Cyan', hex: '#06B6D4' },
  { id: 'indigo', name: 'Indigo', hex: '#6366F1' },
  { id: 'red', name: 'Crimson', hex: '#EF4444' },
  { id: 'slate', name: 'Slate', hex: '#64748B' }
];

export interface FolderModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  parentId?: string | null;
  folderToEdit?: Item | null;
  items: Item[];
  onClose: () => void;
  onSubmit: (data: { title: string; color: string; parentId?: string | null }) => void;
}

export const FolderModal: React.FC<FolderModalProps> = ({
  isOpen,
  mode,
  parentId = null,
  folderToEdit = null,
  items,
  onClose,
  onSubmit
}) => {
  const [title, setTitle] = useState('');
  const [selectedColor, setSelectedColor] = useState(FOLDER_COLORS[0].hex);
  const [targetParentId, setTargetParentId] = useState<string | null>(parentId);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (mode === 'edit' && folderToEdit) {
        setTitle(folderToEdit.title);
        setSelectedColor(folderToEdit.color || FOLDER_COLORS[0].hex);
        setTargetParentId(folderToEdit.parentId || null);
      } else {
        setTitle('');
        setSelectedColor(FOLDER_COLORS[0].hex);
        setTargetParentId(parentId);
      }
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen, mode, folderToEdit, parentId]);

  if (!isOpen) return null;

  const parentFolder = targetParentId ? items.find(i => i.id === targetParentId) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || (mode === 'create' ? 'Untitled Folder' : (folderToEdit?.title || 'Untitled Folder'));
    onSubmit({
      title: cleanTitle,
      color: selectedColor,
      parentId: targetParentId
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
        aria-labelledby="folder-modal-title"
        className="modal-card modal-shadow"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
          width: '100%',
          maxWidth: '540px',
          maxHeight: '90vh',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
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
                background: `${selectedColor}24`,
                color: selectedColor,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <IconFolderPlus size={19} color={selectedColor} />
            </div>
            <div>
              <h2 id="folder-modal-title" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                {mode === 'create' ? 'Create New Folder' : 'Customize Folder'}
              </h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
                Organize notes inside a nested hierarchy with a custom color.
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close">
            <IconClose size={16} />
          </button>
        </header>

        {/* Scrollable Form Body */}
        <form id="folder-modal-form" onSubmit={handleSubmit} style={{ flex: 1, overflowY: 'auto', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Folder Name Input */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="folder-name-input" style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-main)' }}>
              Folder Name
            </label>
            <input
              id="folder-name-input"
              ref={inputRef}
              type="text"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Architecture Specs, Engineering, Personal..."
            />
          </div>

          {/* Nested Tree Location Selector */}
          <FolderLocationSelector
            items={items}
            selectedFolderId={targetParentId}
            onSelectFolderId={setTargetParentId}
            excludeId={folderToEdit?.id}
            label="Parent Location"
          />

          {/* 11-Swatch Color Picker Grid */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-main)' }}>
              Folder Accent Color
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {FOLDER_COLORS.map(c => {
                const isSelected = selectedColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.id}
                    type="button"
                    title={c.name}
                    aria-label={c.name}
                    onClick={() => setSelectedColor(c.hex)}
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      background: c.hex,
                      border: isSelected ? '2px solid var(--bg-surface)' : '1px solid rgba(0,0,0,0.12)',
                      boxShadow: isSelected ? '0 0 0 2px var(--lime-primary)' : 'none',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'transform var(--transition-fast)'
                    }}
                  >
                    {isSelected && (
                      <IconCheck
                        size={14}
                        color={['#B9F32A', '#34D399', '#FBBF24'].includes(c.hex) ? '#0C110E' : '#FFFFFF'}
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Folder Card Preview */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>
              Live Preview
            </span>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-card)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: 'var(--radius-sm)',
                    background: `${selectedColor}24`,
                    color: selectedColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <IconFolder size={17} color={selectedColor} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {title.trim() || 'Untitled Folder'}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    {parentFolder ? `Inside ${parentFolder.title}` : 'Main Workspace (Root)'}
                  </div>
                </div>
              </div>
              <IconChevronRight size={15} color="var(--text-secondary)" />
            </div>
          </div>
        </form>

        {/* Footer */}
        <footer
          style={{
            padding: '12px 22px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '8px',
            flexShrink: 0
          }}
        >
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ minHeight: '36px', padding: '0 16px' }}>
            Cancel
          </button>
          <button type="submit" form="folder-modal-form" className="btn btn-primary btn-sm" style={{ minHeight: '36px', padding: '0 18px' }}>
            {mode === 'create' ? 'Create Folder' : 'Save Folder'}
          </button>
        </footer>
      </section>
    </div>
  );
};
