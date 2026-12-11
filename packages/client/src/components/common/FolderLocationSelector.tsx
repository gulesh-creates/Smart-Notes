import React from 'react';
import { Item, wouldCreateCycle } from '@smartnotes/shared';
import { IconFolder, IconFolderOpen, IconCheck, IconHome } from '../icons/Icons';
import { isSampleOrPrototypeItem } from '../../sampleData';

export interface FolderNode {
  item: Item;
  depth: number;
  path: string;
}

export interface FolderLocationSelectorProps {
  items: Item[];
  selectedFolderId: string | null;
  onSelectFolderId: (id: string | null) => void;
  excludeId?: string | null;
  label?: string;
}

export function buildFolderHierarchy(
  items: Item[],
  excludeId?: string | null
): FolderNode[] {
  const validFolders = items.filter(
    i => i.kind === 'folder' && !i.isDeleted && !isSampleOrPrototypeItem(i)
  );

  const result: FolderNode[] = [];

  const addFolderAndChildren = (
    parentId: string | null,
    depth: number,
    parentPath: string
  ) => {
    const children = validFolders
      .filter(f => f.parentId === parentId)
      .sort((a, b) => (a.title || '').localeCompare(b.title || ''));

    for (const folder of children) {
      if (excludeId && (folder.id === excludeId || wouldCreateCycle(items, excludeId, folder.id))) {
        continue;
      }

      const currentPath = parentPath ? `${parentPath} > ${folder.title}` : folder.title;
      result.push({
        item: folder,
        depth,
        path: currentPath
      });

      addFolderAndChildren(folder.id, depth + 1, currentPath);
    }
  };

  addFolderAndChildren(null, 0, '');
  return result;
}

export const FolderLocationSelector: React.FC<FolderLocationSelectorProps> = ({
  items,
  selectedFolderId,
  onSelectFolderId,
  excludeId = null,
  label = 'Parent Location'
}) => {
  const folderNodes = buildFolderHierarchy(items, excludeId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-main)' }}>
          {label}
        </label>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
          {selectedFolderId === null ? 'Main Workspace (Root)' : 'Inside Selected Folder'}
        </span>
      </div>

      <div
        className="folder-selector-scroll"
        style={{
          maxHeight: '216px',
          overflowY: 'auto',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
          background: 'var(--bg-canvas)',
          padding: '6px',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px'
        }}
      >
        {/* Root / Main Workspace Option */}
        <div
          role="button"
          tabIndex={0}
          style={{
            padding: '8px 10px',
            borderRadius: 'var(--radius-sm)',
            background: selectedFolderId === null ? 'var(--accent-soft-bg)' : 'transparent',
            color: selectedFolderId === null ? 'var(--accent-text)' : 'var(--text-main)',
            fontWeight: selectedFolderId === null ? 600 : 500,
            cursor: 'pointer',
            fontSize: '0.82rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transition: 'background-color var(--transition-fast)'
          }}
          onClick={() => onSelectFolderId(null)}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectFolderId(null)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconHome size={15} color={selectedFolderId === null ? 'var(--accent-text)' : 'var(--text-secondary)'} />
            <div>
              <div style={{ color: selectedFolderId === null ? 'var(--accent-text)' : 'var(--text-main)' }}>
                Main Workspace (Root)
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 400 }}>
                Top-level location outside folders
              </div>
            </div>
          </div>
          {selectedFolderId === null && <IconCheck size={15} color="var(--accent-text)" />}
        </div>

        {/* Nested Folders & Subfolders */}
        {folderNodes.map(node => {
          const isSelected = selectedFolderId === node.item.id;
          const folderColor = node.item.color || '#34D399';

          return (
            <div
              key={node.item.id}
              role="button"
              tabIndex={0}
              style={{
                marginLeft: `${Math.min(node.depth, 5) * 16}px`,
                padding: '7px 10px',
                borderRadius: 'var(--radius-sm)',
                background: isSelected ? 'var(--accent-soft-bg)' : 'transparent',
                color: isSelected ? 'var(--accent-text)' : 'var(--text-main)',
                fontWeight: isSelected ? 600 : 500,
                cursor: 'pointer',
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                transition: 'background-color var(--transition-fast)'
              }}
              onClick={() => onSelectFolderId(node.item.id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectFolderId(node.item.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, overflow: 'hidden' }}>
                <span style={{ color: folderColor, display: 'inline-flex', flexShrink: 0 }}>
                  {isSelected ? <IconFolderOpen size={15} color={folderColor} /> : <IconFolder size={15} color={folderColor} />}
                </span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {node.item.title || 'Untitled Folder'}
                </span>
              </div>
              {isSelected && <IconCheck size={15} color="var(--accent-text)" />}
            </div>
          );
        })}

        {folderNodes.length === 0 && (
          <div style={{ padding: '10px', fontSize: '0.74rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
            No folders created yet. Item will be saved in Main Workspace.
          </div>
        )}
      </div>
    </div>
  );
};
