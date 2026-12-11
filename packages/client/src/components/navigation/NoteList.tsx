import React, { useState } from 'react';
import { Item } from '@smartnotes/shared';
import { formatShortDate } from '../../utils/dateFormat';
import {
  IconSearch,
  IconPin,
  IconClose,
  IconNote,
  IconFolder,
  IconFolderPlus,
  IconFilePlus,
  IconTrash,
  IconRestore,
  IconBack,
  IconChevronRight
} from '../icons/Icons';

export interface NoteListProps {
  title: string;
  folderColor?: string;
  notes: Item[];
  subfolders?: Item[];
  items?: Item[];
  parentFolder?: Item | null;
  selectedNoteId: string | null;
  searchQuery: string;
  isTrashMode?: boolean;
  onSearchChange: (query: string) => void;
  onSelectNote: (noteId: string) => void;
  onSelectFolder?: (folderId: string | null) => void;
  onCreateNote: () => void;
  onCreateFolder?: () => void;
  onDeleteNote?: (noteId: string) => void;
  onTogglePin?: (noteId: string) => void;
  onRestoreItem?: (itemId: string) => void;
  onPermanentDeleteItem?: (itemId: string) => void;
  onEmptyTrash?: () => void;
}

export const NoteList: React.FC<NoteListProps> = ({
  title,
  folderColor,
  notes,
  subfolders = [],
  items = [],
  parentFolder,
  selectedNoteId,
  searchQuery,
  isTrashMode = false,
  onSearchChange,
  onSelectNote,
  onSelectFolder,
  onCreateNote,
  onCreateFolder,
  onDeleteNote,
  onTogglePin,
  onRestoreItem,
  onPermanentDeleteItem,
  onEmptyTrash
}) => {
  const [filterChip, setFilterChip] = useState<'all' | 'pinned' | 'subnotes' | 'media'>('all');

  // Helper: A note is only a "sub-note" when nested directly under ANOTHER note (not under a folder)
  const isNoteChildOfNote = (n: Item): boolean =>
    Boolean(n.parentId && items.some(p => p.id === n.parentId && p.kind === 'note'));

  // Filter subfolders by search query
  const matchingSubfolders = subfolders.filter(sub => {
    if (!searchQuery.trim()) return true;
    return (sub.title || '').toLowerCase().includes(searchQuery.toLowerCase());
  });

  // Filter notes by search query and chip, sorted by pinned then most recently updated first
  const filteredNotes = notes.filter(n => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const titleMatch = (n.title || '').toLowerCase().includes(q);
      const bodyMatch = (n.plainText || '').toLowerCase().includes(q);
      if (!titleMatch && !bodyMatch) return false;
    }

    if (!isTrashMode) {
      if (filterChip === 'pinned') return n.isPinned;
      if (filterChip === 'subnotes') return isNoteChildOfNote(n);
      if (filterChip === 'media') return n.assetIds && n.assetIds.length > 0;
    }

    return true;
  }).sort((a, b) => {
    if (!isTrashMode && a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });

  const highlightMatches = (text: string, q: string) => {
    if (!q.trim()) return text;
    const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === q.toLowerCase() ? (
        <mark key={i} style={{ background: 'var(--lime-primary)', color: 'var(--text-on-lime)', padding: '0 3px', borderRadius: '3px', fontWeight: 700 }}>
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  return (
    <section
      className="notes-column-section"
      aria-label="Folder and note explorer"
      style={{
        width: 'var(--notes-list-w)',
        background: 'var(--bg-canvas)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        flexShrink: 0
      }}
    >
      {/* Context Header */}
      <div
        style={{
          padding: '14px 16px 12px 16px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
            {onSelectFolder && parentFolder !== undefined && (
              <button
                type="button"
                onClick={() => onSelectFolder(parentFolder ? parentFolder.id : null)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  background: 'transparent',
                  border: 'none',
                  padding: '0',
                  cursor: 'pointer',
                  alignSelf: 'flex-start',
                  transition: 'color var(--transition-fast)'
                }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-text)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-secondary)')}
                title={parentFolder ? `Back to ${parentFolder.title}` : 'Back to All Notes'}
              >
                <IconBack size={13} />
                <span>Back to {parentFolder ? parentFolder.title : 'All Notes'}</span>
              </button>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              {folderColor && (
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    background: folderColor,
                    flexShrink: 0
                  }}
                />
              )}
              <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.015em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', margin: 0 }}>
                {title}
              </h2>
            </div>
          </div>

          {!isTrashMode && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              {onCreateFolder && (
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={onCreateFolder}
                  title="New Subfolder"
                  aria-label="New Subfolder"
                >
                  <IconFolderPlus size={14} />
                </button>
              )}
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={onCreateNote}
                title="New Note in Folder"
                aria-label="New Note in Folder"
              >
                <IconFilePlus size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Pill Search Bar */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            height: '36px',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            padding: '0 12px',
            gap: '8px'
          }}
        >
          <span style={{ color: 'var(--text-secondary)', display: 'flex', flexShrink: 0 }}>
            <IconSearch size={14} />
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            placeholder={`Filter in ${title}...`}
            spellCheck={false}
            autoCorrect="off"
            aria-label={`Filter in ${title}`}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              padding: 0,
              fontSize: '0.8125rem',
              color: 'var(--text-main)',
              outline: 'none'
            }}
          />
          {searchQuery && (
            <button
              type="button"
              style={{ background: 'transparent', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', display: 'flex' }}
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              <IconClose size={13} />
            </button>
          )}
        </div>

        {/* Filter Chips */}
        {!isTrashMode && (
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {(['all', 'pinned', 'subnotes', 'media'] as const).map(chip => {
              const isActive = filterChip === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setFilterChip(chip)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 'var(--radius-pill)',
                    border: 'none',
                    fontSize: '0.72rem',
                    fontWeight: isActive ? 600 : 500,
                    cursor: 'pointer',
                    background: isActive ? 'var(--lime-primary)' : 'var(--bg-surface-elevated)',
                    color: isActive ? 'var(--text-on-lime)' : 'var(--text-secondary)',
                    transition: 'background-color var(--transition-fast), color var(--transition-fast)'
                  }}
                >
                  {chip === 'all' && 'All'}
                  {chip === 'pinned' && 'Pinned'}
                  {chip === 'subnotes' && 'Sub-notes'}
                  {chip === 'media' && 'With Docs'}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Trash Mode Banner */}
      {isTrashMode && notes.length > 0 && onEmptyTrash && (
        <div
          style={{
            margin: '12px 12px 0 12px',
            padding: '10px 14px',
            borderRadius: 'var(--radius-card)',
            background: 'var(--danger-bg)',
            border: '1px solid var(--danger-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px'
          }}
        >
          <span className="tabular-nums" style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--danger-text)' }}>
            {notes.length} deleted item{notes.length !== 1 ? 's' : ''}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-danger"
            style={{ fontSize: '0.72rem', padding: '3px 10px', minHeight: '26px', borderRadius: 'var(--radius-sm)' }}
            onClick={onEmptyTrash}
          >
            Empty Trash
          </button>
        </div>
      )}

      {/* Explorer Content: Subfolders & Notes */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* SUBFOLDERS SECTION */}
        {!isTrashMode && matchingSubfolders.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)', padding: '0 4px' }}>
              Subfolders ({matchingSubfolders.length})
            </span>

            {matchingSubfolders.map(subfolder => {
              const childNotesCount = (items || []).filter(i => i.kind === 'note' && i.parentId === subfolder.id && !i.isDeleted).length;
              const childFoldersCount = (items || []).filter(i => i.kind === 'folder' && i.parentId === subfolder.id && !i.isDeleted).length;

              return (
                <div
                  key={subfolder.id}
                  role="button"
                  tabIndex={0}
                  style={{
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-card)',
                    padding: '10px 12px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    transition: 'background-color var(--transition-fast)'
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-surface-hover)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-surface-elevated)')}
                  onClick={() => onSelectFolder?.(subfolder.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectFolder?.(subfolder.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <span style={{ display: 'flex', color: subfolder.color || '#34D399', flexShrink: 0 }}>
                      <IconFolder size={17} color={subfolder.color || '#34D399'} />
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {highlightMatches(subfolder.title, searchQuery)}
                      </span>
                      <span className="tabular-nums" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                        {childNotesCount} note{childNotesCount !== 1 ? 's' : ''}
                        {childFoldersCount > 0 ? ` · ${childFoldersCount} subfolder${childFoldersCount !== 1 ? 's' : ''}` : ''}
                      </span>
                    </div>
                  </div>
                  <span style={{ color: 'var(--text-secondary)', display: 'flex', flexShrink: 0 }}>
                    <IconChevronRight size={15} />
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* NOTES / TRASH ITEMS SECTION */}
        {filteredNotes.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {!isTrashMode && (
              <span style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)', padding: '0 4px' }}>
                Notes ({filteredNotes.length})
              </span>
            )}

            {filteredNotes.map(n => {
              const isSelected = selectedNoteId === n.id;
              const isFolderItem = n.kind === 'folder';
              const isSubnote = !isFolderItem && isNoteChildOfNote(n);
              const mediaCount = (n.assetIds || []).length;
              const plain = n.plainText || '';

              return (
                <article
                  key={n.id}
                  style={{
                    background: isSelected ? 'var(--bg-surface-elevated)' : 'var(--bg-surface)',
                    border: isSelected ? '1px solid var(--border-focus)' : '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-card)',
                    padding: '14px',
                    cursor: isTrashMode ? 'default' : 'pointer',
                    transition: 'background-color var(--transition-fast), border-color var(--transition-fast)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                  onClick={() => {
                    if (!isTrashMode && !isFolderItem) {
                      onSelectNote(n.id);
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
                      {isFolderItem && <IconFolder size={15} color={n.color || '#34D399'} />}
                      <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.35, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {highlightMatches(n.title || (isFolderItem ? 'Untitled Folder' : 'Untitled Note'), searchQuery)}
                      </h3>
                    </div>

                    {!isTrashMode && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                        {onTogglePin && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTogglePin(n.id);
                            }}
                            style={{
                              width: '24px',
                              height: '24px',
                              border: 'none',
                              borderRadius: '6px',
                              background: n.isPinned ? 'var(--accent-soft-bg)' : 'transparent',
                              color: n.isPinned ? 'var(--accent-text)' : 'var(--text-tertiary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer'
                            }}
                            title={n.isPinned ? 'Unpin note' : 'Pin note'}
                            aria-label={n.isPinned ? 'Unpin note' : 'Pin note'}
                          >
                            <IconPin size={13} />
                          </button>
                        )}
                        {onDeleteNote && (
                          <button
                            type="button"
                            style={{
                              width: '24px',
                              height: '24px',
                              border: 'none',
                              borderRadius: '6px',
                              background: 'transparent',
                              color: 'var(--text-tertiary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer'
                            }}
                            onMouseEnter={e => (e.currentTarget.style.color = 'var(--danger-text)')}
                            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-tertiary)')}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteNote(n.id);
                            }}
                            title="Move to Trash"
                            aria-label="Delete Note"
                          >
                            <IconTrash size={13} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {!isFolderItem && (
                    <p
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--text-secondary)',
                        lineHeight: 1.45,
                        margin: 0,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                      }}
                    >
                      {highlightMatches(plain.slice(0, 110) || 'No content yet...', searchQuery)}
                    </p>
                  )}

                  <footer style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.6875rem', color: 'var(--text-secondary)', paddingTop: '4px' }}>
                    <span className="tabular-nums">{formatShortDate(n.updatedAt)}</span>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      {isSubnote && <span className="badge badge-lime">Sub-note</span>}
                      {mediaCount > 0 && <span className="badge">{mediaCount} doc{mediaCount > 1 ? 's' : ''}</span>}
                    </div>
                  </footer>

                  {/* Trash Restore / Delete Permanently Actions */}
                  {isTrashMode && (onRestoreItem || onPermanentDeleteItem) && (
                    <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)', marginTop: '2px' }}>
                      {onRestoreItem && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{
                            flex: 1,
                            color: 'var(--accent-text)',
                            background: 'var(--bg-surface-elevated)',
                            fontSize: '0.74rem'
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRestoreItem(n.id);
                          }}
                        >
                          <IconRestore size={13} />
                          Restore
                        </button>
                      )}
                      {onPermanentDeleteItem && (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          style={{ flex: 1, fontSize: '0.74rem' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onPermanentDeleteItem(n.id);
                          }}
                        >
                          <IconTrash size={13} />
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* EMPTY STATES */}
        {!isTrashMode && filteredNotes.length === 0 && matchingSubfolders.length > 0 && (
          <div
            style={{
              textAlign: 'center',
              padding: '20px 14px',
              color: 'var(--text-secondary)',
              border: '1px dashed var(--border-medium)',
              borderRadius: 'var(--radius-card)'
            }}
          >
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>
              No direct notes in this folder
            </div>
            <div style={{ fontSize: '0.74rem', marginTop: '4px' }}>
              Select a subfolder above to view its notes, or create a note here.
            </div>
          </div>
        )}

        {filteredNotes.length === 0 && matchingSubfolders.length === 0 && (
          <div style={{ textAlign: 'center', padding: '44px 16px', color: 'var(--text-tertiary)' }}>
            <IconNote size={30} style={{ margin: '0 auto 10px auto', opacity: 0.4 }} />
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              {isTrashMode ? 'Trash is empty' : 'No notes found'}
            </div>
            <div style={{ fontSize: '0.76rem', marginTop: '4px' }}>
              {isTrashMode ? 'Deleted items will appear here' : 'Try a different filter or create a new note'}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
