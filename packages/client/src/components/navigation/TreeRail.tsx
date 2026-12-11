import React, { useState, useEffect } from 'react';
import { Item } from '@smartnotes/shared';
import { isSampleOrPrototypeItem } from '../../sampleData';
import {
  IconFolder,
  IconFolderOpen,
  IconFolderPlus,
  IconFilePlus,
  IconNote,
  IconSubnote,
  IconPlus,
  IconChevronRight,
  IconChevronDown,
  IconTrash,
  IconPin,
  IconMove,
  IconSliders,
  IconKey,
  IconFlame,
  IconFiles,
  IconLayers,
  IconHardDrive
} from '../icons/Icons';

export interface TreeRailProps {
  items: Item[];
  selectedFolderId: string | null;
  selectedNoteId: string | null;
  specialFilter: 'all' | 'projects' | 'pinned' | 'recent' | 'trash' | 'github' | 'consistency';
  githubCount?: number;
  consistencyStreak?: number;
  cloudSyncState?: 'synced' | 'pending' | 'offline' | 'conflict';
  onSelectFolder: (folderId: string | null) => void;
  onSelectNote: (noteId: string) => void;
  onSelectSpecialFilter: (filter: 'all' | 'projects' | 'pinned' | 'recent' | 'trash' | 'github' | 'consistency') => void;
  onCreateFolder: (parentId: string | null) => void;
  onRenameFolder: (folderId: string) => void;
  onCreateNote: (parentId: string | null) => void;
  onMoveItem: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
}

export const TreeRail: React.FC<TreeRailProps> = ({
  items,
  selectedFolderId,
  selectedNoteId,
  specialFilter,
  githubCount = 0,
  consistencyStreak = 0,
  cloudSyncState = 'synced',
  onSelectFolder,
  onSelectNote,
  onSelectSpecialFilter,
  onCreateFolder,
  onRenameFolder,
  onCreateNote,
  onMoveItem,
  onDeleteItem
}) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Auto-expand ancestors when a note or folder is selected
  useEffect(() => {
    const targetId = selectedNoteId || selectedFolderId;
    if (targetId) {
      const activeItem = items.find(i => i.id === targetId);
      if (activeItem?.parentId) {
        setExpandedIds(prev => {
          const next = new Set(prev);
          let currParentId: string | null = activeItem.parentId;
          while (currParentId) {
            next.add(currParentId);
            const parent = items.find(i => i.id === currParentId);
            currParentId = parent?.parentId || null;
          }
          return next;
        });
      }
    }
  }, [selectedNoteId, selectedFolderId, items]);

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeNotes = items.filter(i => i.kind === 'note' && !i.isDeleted && !isSampleOrPrototypeItem(i));
  const activeFolders = items.filter(i => i.kind === 'folder' && !i.isDeleted && !isSampleOrPrototypeItem(i));
  const pinnedNotes = activeNotes.filter(n => n.isPinned);
  const trashedItems = items.filter(i => i.isDeleted && !isSampleOrPrototypeItem(i));

  // Recursive tree renderer for unlimited depth
  const renderTreeItem = (item: Item, depth = 0) => {
    const childFolders = items.filter(i => i.kind === 'folder' && i.parentId === item.id && !i.isDeleted && !isSampleOrPrototypeItem(i));
    const childNotes = items.filter(i => i.kind === 'note' && i.parentId === item.id && !i.isDeleted && !isSampleOrPrototypeItem(i));
    const hasChildren = childFolders.length + childNotes.length > 0;
    const isExpanded = expandedIds.has(item.id);

    const isActiveNote = item.kind === 'note' && selectedNoteId === item.id;
    const isFolder = item.kind === 'folder';
    const isFolderSelected = isFolder && selectedFolderId === item.id && (specialFilter === 'all' || specialFilter === 'projects');
    const isAnyNoteActive = Boolean(selectedNoteId);
    const folderColor = item.color || '#34D399';

    let rowClassName = 'tree-row';
    let rowBg = 'transparent';
    let rowColor = 'var(--text-secondary)';
    let rowFontWeight = 500;
    let rowBorderLeft = '2px solid transparent';

    if (isActiveNote) {
      rowClassName += ' selected active-note';
      rowBg = 'var(--accent-soft-bg)';
      rowColor = 'var(--accent-text)';
      rowFontWeight = 600;
      rowBorderLeft = '2px solid var(--accent-text)';
    } else if (isFolderSelected && isAnyNoteActive) {
      rowClassName += ' active-parent-folder';
      rowBg = 'var(--bg-surface-elevated)';
      rowColor = 'var(--text-main)';
      rowFontWeight = 600;
      rowBorderLeft = `2px solid ${folderColor}`;
    } else if (isFolderSelected && !isAnyNoteActive) {
      rowClassName += ' active-folder-direct';
      rowBg = 'var(--bg-surface-elevated)';
      rowColor = 'var(--text-main)';
      rowFontWeight = 600;
      rowBorderLeft = `2px solid ${folderColor}`;
    }

    const isChildOfNote = !isFolder && Boolean(item.parentId && items.find(p => p.id === item.parentId)?.kind === 'note');

    return (
      <div key={item.id} className="tree-node-item">
        <div
          className={rowClassName}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 8px',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            fontSize: '0.8125rem',
            color: rowColor,
            background: rowBg,
            fontWeight: rowFontWeight,
            borderLeft: rowBorderLeft,
            transition: 'background-color var(--transition-fast), color var(--transition-fast)'
          }}
          onClick={() => {
            if (item.kind === 'folder') {
              onSelectFolder(item.id);
              if (hasChildren && !isExpanded) {
                setExpandedIds(prev => new Set(prev).add(item.id));
              }
            } else {
              onSelectNote(item.id);
            }
          }}
        >
          {/* Fold arrow toggle */}
          <span
            style={{
              width: '15px',
              height: '15px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: hasChildren ? 0.85 : 0.18,
              flexShrink: 0
            }}
            onClick={(e) => hasChildren && toggleExpand(item.id, e)}
          >
            {hasChildren && (isExpanded ? <IconChevronDown size={13} /> : <IconChevronRight size={13} />)}
          </span>

          {/* Node Icon */}
          <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
            {item.kind === 'folder' ? (
              isExpanded ? (
                <IconFolderOpen size={15} color={folderColor} />
              ) : (
                <IconFolder size={15} color={folderColor} />
              )
            ) : isChildOfNote ? (
              <IconSubnote size={14} color={isActiveNote ? 'var(--accent-text)' : 'var(--text-tertiary)'} />
            ) : (
              <IconNote size={14} color={isActiveNote ? 'var(--accent-text)' : 'var(--text-tertiary)'} />
            )}
          </span>

          {/* Title */}
          <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {item.title || (item.kind === 'folder' ? 'Untitled Folder' : 'Untitled Note')}
          </span>

          {/* Row Actions: Hover-only to preserve clean readability of titles */}
          <div className="tree-row-actions">
            {item.kind === 'folder' ? (
              <>
                <button
                  type="button"
                  className="tree-action-btn"
                  title="Rename & Customize Folder"
                  aria-label="Rename Folder"
                  onClick={(e) => { e.stopPropagation(); onRenameFolder(item.id); }}
                >
                  <IconSliders size={12} />
                </button>
                <button
                  type="button"
                  className="tree-action-btn"
                  title="New Subfolder"
                  aria-label="New Subfolder"
                  onClick={(e) => { e.stopPropagation(); onCreateFolder(item.id); }}
                >
                  <IconFolderPlus size={12} />
                </button>
                <button
                  type="button"
                  className="tree-action-btn"
                  title="New Note in Folder"
                  aria-label="New Note in Folder"
                  onClick={(e) => { e.stopPropagation(); onCreateNote(item.id); }}
                >
                  <IconPlus size={12} />
                </button>
              </>
            ) : (
              <button
                type="button"
                className="tree-action-btn"
                title="Move Note"
                aria-label="Move Note"
                onClick={(e) => { e.stopPropagation(); onMoveItem(item.id); }}
              >
                <IconMove size={12} />
              </button>
            )}
            <button
              type="button"
              className="tree-action-btn tree-action-delete"
              title="Move to Trash"
              aria-label="Delete"
              onClick={(e) => { e.stopPropagation(); onDeleteItem(item.id); }}
            >
              <IconTrash size={12} />
            </button>
          </div>
        </div>

        {/* Nested Child Items with vertical guide line */}
        {hasChildren && isExpanded && (
          <div
            className="tree-sub-list"
            style={{
              marginLeft: '14px',
              paddingLeft: '8px',
              borderLeft: '1px solid var(--border-subtle)',
              marginTop: '2px',
              marginBottom: '2px',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px'
            }}
          >
            {childFolders.map(cf => renderTreeItem(cf, depth + 1))}
            {childNotes.map(cn => renderTreeItem(cn, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const rootFolders = items.filter(i => i.kind === 'folder' && i.parentId === null && !i.isDeleted && !isSampleOrPrototypeItem(i));
  const rootNotes = items.filter(i => i.kind === 'note' && i.parentId === null && !i.isDeleted && !isSampleOrPrototypeItem(i));

  const filterBtnStyle = (active: boolean): React.CSSProperties => ({
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '7px 10px',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    background: active ? 'var(--bg-surface-elevated)' : 'transparent',
    color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
    fontWeight: active ? 600 : 500,
    fontSize: '0.8125rem',
    cursor: 'pointer',
    transition: 'background-color var(--transition-fast), color var(--transition-fast)'
  });

  return (
    <aside
      className="tree-rail-sidebar"
      style={{
        width: 'var(--sidebar-w)',
        background: 'var(--bg-surface)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        flexShrink: 0,
        height: '100%',
        userSelect: 'none'
      }}
    >
      {/* Top & Scrollable Tree */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* WORKSPACE Header & Primary Filters */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>
              Workspace
            </span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                className="tree-action-btn"
                onClick={() => onCreateFolder(null)}
                title="Create Root Folder"
                aria-label="New Folder"
              >
                <IconFolderPlus size={14} />
              </button>
              <button
                type="button"
                className="tree-action-btn"
                onClick={() => onCreateNote(null)}
                title="Create Root Note"
                aria-label="New Note"
              >
                <IconFilePlus size={14} />
              </button>
            </div>
          </div>

          <nav aria-label="Primary workspace filters" style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <button
              type="button"
              style={filterBtnStyle(specialFilter === 'all' && selectedFolderId === null)}
              onClick={() => onSelectSpecialFilter('all')}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconFiles size={15} />
                <span>All Notes</span>
              </span>
              <span className="tabular-nums" style={{ fontSize: '0.72rem', fontWeight: 600 }}>
                {activeNotes.length}
              </span>
            </button>

            <button
              type="button"
              style={filterBtnStyle(specialFilter === 'projects')}
              onClick={() => onSelectSpecialFilter('projects')}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconLayers size={15} />
                <span>Projects</span>
              </span>
              <span
                className="tabular-nums"
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: specialFilter === 'projects' ? '1px 8px' : '0',
                  borderRadius: 'var(--radius-pill)',
                  background: specialFilter === 'projects' ? 'var(--bg-surface)' : 'transparent'
                }}
              >
                {activeFolders.length}
              </span>
            </button>

            <button
              type="button"
              style={filterBtnStyle(specialFilter === 'pinned')}
              onClick={() => onSelectSpecialFilter('pinned')}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconPin size={15} />
                <span>Pinned</span>
              </span>
              <span className="tabular-nums" style={{ fontSize: '0.72rem', fontWeight: 600 }}>
                {pinnedNotes.length}
              </span>
            </button>

            <button
              type="button"
              style={filterBtnStyle(specialFilter === 'trash')}
              onClick={() => onSelectSpecialFilter('trash')}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconTrash size={15} />
                <span>Trash</span>
              </span>
              <span
                className="tabular-nums"
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: trashedItems.length > 0 && specialFilter === 'trash' ? 'var(--danger-text)' : undefined
                }}
              >
                {trashedItems.length}
              </span>
            </button>

            <button
              type="button"
              style={filterBtnStyle(specialFilter === 'github')}
              onClick={() => onSelectSpecialFilter('github')}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconKey size={15} />
                <span>GitHub Tokens</span>
              </span>
              <span className="tabular-nums" style={{ fontSize: '0.72rem', fontWeight: 600 }}>
                {githubCount}
              </span>
            </button>

            <button
              type="button"
              style={filterBtnStyle(specialFilter === 'consistency')}
              onClick={() => onSelectSpecialFilter('consistency')}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconFlame size={15} color="var(--warning)" />
                <span>Consistency</span>
              </span>
              {consistencyStreak > 0 ? (
                <span
                  className="tabular-nums"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.6875rem',
                    fontWeight: 600,
                    padding: '1px 8px',
                    borderRadius: 'var(--radius-pill)',
                    background: 'var(--warning-bg)',
                    color: 'var(--warning-text)'
                  }}
                >
                  {consistencyStreak}d
                </span>
              ) : (
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Focus</span>
              )}
            </button>
          </nav>
        </div>

        <div style={{ height: '1px', background: 'var(--border-subtle)' }} />

        {/* Unlimited Hierarchy Section */}
        <div>
          <div style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', padding: '0 8px 6px 8px', letterSpacing: '0.06em' }}>
            Folders & Sub-notes
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {rootFolders.map(rf => renderTreeItem(rf, 0))}
            {rootNotes.map(rn => renderTreeItem(rn, 0))}
          </div>

          {rootFolders.length === 0 && rootNotes.length === 0 && (
            <div style={{ padding: '16px 8px', fontSize: '0.78rem', color: 'var(--text-tertiary)', textAlign: 'center' }}>
              No folders or notes yet.
            </div>
          )}
        </div>
      </div>

      {/* Subtle Offline Vault Footer Indicator */}
      <div
        style={{
          padding: '10px 14px',
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.72rem',
          color: 'var(--text-secondary)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <IconHardDrive size={14} />
          <span className="tabular-nums">Local Vault · {activeNotes.length} notes</span>
        </div>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: cloudSyncState === 'synced' ? 'var(--synced-text)' : 'var(--text-tertiary)' }}>
          {cloudSyncState === 'offline' ? 'OFFLINE' : 'INDEXEDDB'}
        </span>
      </div>
    </aside>
  );
};
