import React, { useState, useEffect, useRef } from 'react';
import { Item } from '@smartnotes/shared';
import { formatShortDate } from '../../utils/dateFormat';
import { isSampleOrPrototypeItem } from '../../sampleData';
import {
  IconSearch,
  IconNote,
  IconFolder,
  IconFilePlus,
  IconFolderPlus,
  IconFlame,
  IconKey,
  IconClose
} from '../icons/Icons';

export interface CommandSearchModalProps {
  isOpen: boolean;
  items: Item[];
  onClose: () => void;
  onSelectNote: (noteId: string) => void;
  onSelectFolder: (folderId: string) => void;
  onCreateNote: () => void;
  onCreateFolder: () => void;
  onOpenConsistency: () => void;
  onOpenGitHubVault: () => void;
}

export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({
  isOpen,
  items,
  onClose,
  onSelectNote,
  onSelectFolder,
  onCreateNote,
  onCreateFolder,
  onOpenConsistency,
  onOpenGitHubVault
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeItems = items.filter(i => !i.isDeleted && !isSampleOrPrototypeItem(i));
  const q = query.trim().toLowerCase();

  const matchingFolders = activeItems
    .filter(i => i.kind === 'folder' && (!q || (i.title || '').toLowerCase().includes(q)))
    .slice(0, 5);

  const matchingNotes = activeItems
    .filter(i => {
      if (i.kind !== 'note') return false;
      if (!q) return true;
      const inTitle = (i.title || '').toLowerCase().includes(q);
      const inBody = (i.plainText || '').toLowerCase().includes(q);
      const inBlocks = (i.blocks || []).some(
        b => (b.content || '').toLowerCase().includes(q) || ((b.meta?.title as string) || '').toLowerCase().includes(q)
      );
      return inTitle || inBody || inBlocks;
    })
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 8);

  const quickActions = [
    { id: 'act-note', label: 'Create New Note', shortcut: 'Ctrl+N', icon: <IconFilePlus size={15} />, run: onCreateNote },
    { id: 'act-folder', label: 'Create New Folder', shortcut: '', icon: <IconFolderPlus size={15} />, run: onCreateFolder },
    { id: 'act-consistency', label: 'Open Consistency Tracker', shortcut: '', icon: <IconFlame size={15} color="var(--warning)" />, run: onOpenConsistency },
    { id: 'act-github', label: 'Open GitHub Tokens Vault', shortcut: '', icon: <IconKey size={15} />, run: onOpenGitHubVault }
  ].filter(a => !q || a.label.toLowerCase().includes(q));

  type SearchEntry =
    | { type: 'note'; item: Item }
    | { type: 'folder'; item: Item }
    | { type: 'action'; action: (typeof quickActions)[number] };

  const entries: SearchEntry[] = [
    ...matchingNotes.map(item => ({ type: 'note' as const, item })),
    ...matchingFolders.map(item => ({ type: 'folder' as const, item })),
    ...quickActions.map(action => ({ type: 'action' as const, action }))
  ];

  const handleSelectEntry = (entry: SearchEntry) => {
    if (entry.type === 'note') {
      onSelectNote(entry.item.id);
    } else if (entry.type === 'folder') {
      onSelectFolder(entry.item.id);
    } else {
      entry.action.run();
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (entries.length > 0 ? (prev + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (entries.length > 0 ? (prev - 1 + entries.length) % entries.length : 0));
    } else if (e.key === 'Enter' && entries[activeIndex]) {
      e.preventDefault();
      handleSelectEntry(entries[activeIndex]);
    }
  };

  let flatIdx = -1;

  return (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--bg-backdrop)',
        backdropFilter: 'blur(6px)',
        zIndex: 2800,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '72px 16px 16px 16px'
      }}
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Global Workspace Search"
        className="modal-card modal-shadow"
        style={{
          width: '100%',
          maxWidth: '580px',
          maxHeight: '76vh',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-medium)',
          borderRadius: 'var(--radius-card)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
        onClick={e => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Header */}
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}
        >
          <IconSearch size={17} color="var(--text-secondary)" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search notes, folders, prompts, or jump to tools..."
            spellCheck={false}
            autoCorrect="off"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '0.92rem',
              color: 'var(--text-main)'
            }}
          />
          {query && (
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              onClick={() => setQuery('')}
              aria-label="Clear query"
            >
              <IconClose size={14} />
            </button>
          )}
          <kbd
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.68rem',
              padding: '2px 6px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-secondary)'
            }}
          >
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {matchingNotes.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)', padding: '2px 8px' }}>
                {q ? 'Matching Notes' : 'Recent Notes'}
              </span>
              {matchingNotes.map(note => {
                flatIdx++;
                const isActive = flatIdx === activeIndex;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => { onSelectNote(note.id); onClose(); }}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: 'none',
                      background: isActive ? 'var(--bg-surface-elevated)' : 'transparent',
                      color: 'var(--text-main)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <IconNote size={15} color={isActive ? 'var(--accent-text)' : 'var(--text-secondary)'} />
                      <span style={{ fontSize: '0.84rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {note.title || 'Untitled Note'}
                      </span>
                    </div>
                    <span className="tabular-nums" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', flexShrink: 0 }}>
                      {formatShortDate(note.updatedAt)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {matchingFolders.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)', padding: '2px 8px' }}>
                Folders
              </span>
              {matchingFolders.map(folder => {
                flatIdx++;
                const isActive = flatIdx === activeIndex;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => { onSelectFolder(folder.id); onClose(); }}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: 'none',
                      background: isActive ? 'var(--bg-surface-elevated)' : 'transparent',
                      color: 'var(--text-main)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      textAlign: 'left'
                    }}
                  >
                    <IconFolder size={15} color={folder.color || '#34D399'} />
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{folder.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {quickActions.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)', padding: '2px 8px' }}>
                Quick Actions
              </span>
              {quickActions.map(act => {
                flatIdx++;
                const isActive = flatIdx === activeIndex;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => { act.run(); onClose(); }}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: 'none',
                      background: isActive ? 'var(--bg-surface-elevated)' : 'transparent',
                      color: 'var(--text-main)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      textAlign: 'left'
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.84rem', fontWeight: 500 }}>
                      {act.icon}
                      {act.label}
                    </span>
                    {act.shortcut && (
                      <kbd style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                        {act.shortcut}
                      </kbd>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {entries.length === 0 && (
            <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
              No matching notes, folders, or actions found.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
