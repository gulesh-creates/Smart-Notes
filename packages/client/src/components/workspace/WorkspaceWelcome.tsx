import React from 'react';
import { Item, getDescendantIds } from '@smartnotes/shared';
import { formatShortDate } from '../../utils/dateFormat';
import { isSampleOrPrototypeItem } from '../../sampleData';
import {
  IconFiles,
  IconFolder,
  IconChevronRight,
  IconFlame,
  IconKey,
  IconSparkles,
  IconFolderPlus
} from '../icons/Icons';

export interface WorkspaceWelcomeProps {
  items: Item[];
  consistencyStreak?: number;
  onOpenCreateNoteModal: (parentId?: string | null) => void;
  onOpenCreateFolderModal: (parentId?: string | null) => void;
  onSelectNote: (noteId: string) => void;
  onSelectFolder: (folderId: string | null) => void;
  onSelectSpecialFilter: (filter: 'all' | 'projects' | 'pinned' | 'recent' | 'trash' | 'github' | 'consistency') => void;
  isMobile?: boolean;
}

export const WorkspaceWelcome: React.FC<WorkspaceWelcomeProps> = ({
  items,
  consistencyStreak = 0,
  onOpenCreateFolderModal,
  onSelectNote,
  onSelectFolder,
  onSelectSpecialFilter,
  isMobile = false
}) => {
  const activeNotes = items.filter(i => i.kind === 'note' && !i.isDeleted && !isSampleOrPrototypeItem(i));
  const activeFolders = items.filter(i => i.kind === 'folder' && !i.isDeleted && !isSampleOrPrototypeItem(i));
  // Root folders only for "Top-Level Projects & Folders" grid
  const rootFolders = activeFolders.filter(f => f.parentId === null);

  // Recent notes sorted by updatedAt descending
  const recentNotes = [...activeNotes]
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 4);

  const getFolderBreadcrumb = (parentId: string | null): string => {
    if (!parentId) return 'Workspace Root';
    const parts: string[] = [];
    let curr: string | null = parentId;
    let safety = 0;
    while (curr && safety < 10) {
      const f = items.find(i => i.id === curr);
      if (!f) break;
      parts.unshift(f.title || 'Untitled');
      curr = f.parentId;
      safety++;
    }
    return parts.join(' / ') || 'Workspace Root';
  };

  return (
    <div
      className="workspace-welcome-canvas"
      style={{
        flex: 1,
        overflowY: 'auto',
        padding: isMobile ? '20px 16px 96px 16px' : '32px 36px 56px 36px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        background: 'var(--bg-canvas)'
      }}
    >
      <div style={{ maxWidth: '820px', width: '100%', display: 'flex', flexDirection: 'column', gap: '28px' }}>
        {/* Welcome Hero Card */}
        <section
          aria-label="Workspace Welcome"
          className="paper-highlight"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-card)',
            padding: isMobile ? '20px' : '28px 32px',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--lime-primary)',
                color: 'var(--text-on-lime)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <IconFiles size={21} />
            </div>
            <div>
              <h1 style={{ fontSize: isMobile ? '1.25rem' : '1.45rem', fontWeight: 800, color: 'var(--text-main)', margin: 0, letterSpacing: '-0.02em' }}>
                Smart Notes Workspace
              </h1>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Offline-first knowledge base, nested project hierarchies, prompt checklists, and consistency tracking.
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px',
              flexWrap: 'wrap',
              paddingTop: '14px',
              borderTop: '1px solid var(--border-subtle)'
            }}
          >
            {/* Compact Telemetry */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
              <span className="tabular-nums" style={{ color: 'var(--text-main)', fontWeight: 600 }}>
                {activeFolders.length} Folder{activeFolders.length !== 1 ? 's' : ''}
              </span>
              <span style={{ color: 'var(--text-tertiary)' }}>·</span>
              <span className="tabular-nums" style={{ color: 'var(--text-main)', fontWeight: 600 }}>
                {activeNotes.length} Note{activeNotes.length !== 1 ? 's' : ''}
              </span>
              <span style={{ color: 'var(--text-tertiary)' }}>·</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--warning-text)', fontWeight: 600 }} className="tabular-nums">
                <IconFlame size={14} color="var(--warning)" />
                {consistencyStreak}d Streak
              </span>
            </div>

            {/* Two Clean Shortcut Pills */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onSelectSpecialFilter('consistency')}
                style={{ fontSize: '0.76rem', gap: '6px' }}
              >
                <IconFlame size={14} color="var(--warning)" />
                Open Consistency Tracker
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onSelectSpecialFilter('github')}
                style={{ fontSize: '0.76rem', gap: '6px' }}
              >
                <IconKey size={14} color="var(--accent-text)" />
                Open GitHub Vault
              </button>
            </div>
          </div>
        </section>

        {/* Top-Level Projects & Folders Grid */}
        <section aria-label="Top-Level Projects and Folders" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, letterSpacing: '-0.01em' }}>
              Top-Level Projects & Folders
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className="tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                {rootFolders.length} root folder{rootFolders.length !== 1 ? 's' : ''}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenCreateFolderModal(null)}
                style={{ fontSize: '0.74rem', minHeight: '28px', padding: '3px 10px' }}
              >
                <IconFolderPlus size={13} />
                New Folder
              </button>
            </div>
          </div>

          {rootFolders.length === 0 ? (
            <div
              style={{
                padding: '28px 20px',
                borderRadius: 'var(--radius-card)',
                border: '1px dashed var(--border-medium)',
                background: 'var(--bg-surface)',
                textAlign: 'center',
                color: 'var(--text-secondary)',
                fontSize: '0.84rem'
              }}
            >
              No folders created yet. Click <strong>New Folder</strong> to organize your workspace.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                gap: '12px'
              }}
            >
              {rootFolders.map(folder => {
                const folderColor = folder.color || '#34D399';
                const descendantIds = getDescendantIds(items, folder.id);
                const nestedNotesCount = items.filter(
                  i => descendantIds.has(i.id) && i.kind === 'note' && !i.isDeleted && !isSampleOrPrototypeItem(i)
                ).length;
                const subfoldersCount = items.filter(
                  i => descendantIds.has(i.id) && i.kind === 'folder' && !i.isDeleted && !isSampleOrPrototypeItem(i)
                ).length;

                return (
                  <div
                    key={folder.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectFolder(folder.id)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectFolder(folder.id)}
                    style={{
                      background: 'var(--bg-surface-elevated)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-card)',
                      padding: '16px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      transition: 'background-color var(--transition-fast), border-color var(--transition-fast)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--bg-surface-hover)';
                      e.currentTarget.style.borderColor = folderColor;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'var(--bg-surface-elevated)';
                      e.currentTarget.style.borderColor = 'var(--border-subtle)';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: 'var(--radius-sm)',
                          background: `${folderColor}22`,
                          color: folderColor,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        <IconFolder size={19} color={folderColor} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {folder.title || 'Untitled Folder'}
                        </h3>
                        <p className="tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: '2px 0 0 0', fontWeight: 500 }}>
                          {nestedNotesCount} note{nestedNotesCount !== 1 ? 's' : ''}
                          {subfoldersCount > 0 ? ` · ${subfoldersCount} subfolder${subfoldersCount !== 1 ? 's' : ''}` : ''}
                        </p>
                      </div>
                    </div>
                    <IconChevronRight size={16} color="var(--text-secondary)" />
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Activity Grid */}
        {recentNotes.length > 0 && (
          <section aria-label="Recent Activity" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, letterSpacing: '-0.01em' }}>
                Recent Activity
              </h2>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                Click note to open editor
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                gap: '12px'
              }}
            >
              {recentNotes.map(note => {
                const parentPath = getFolderBreadcrumb(note.parentId);
                const hasImprovements = Array.isArray(note.blocks) && note.blocks.some(b => b.type === 'task_item');
                const isSubnote = Boolean(note.parentId && items.some(p => p.id === note.parentId && p.kind === 'note'));
                const docsCount = note.assetIds?.length || 0;

                return (
                  <article
                    key={note.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectNote(note.id)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectNote(note.id)}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-card)',
                      padding: '16px',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '12px',
                      transition: 'background-color var(--transition-fast), border-color var(--transition-fast)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--bg-surface-elevated)';
                      e.currentTarget.style.borderColor = 'var(--border-medium)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'var(--bg-surface)';
                      e.currentTarget.style.borderColor = 'var(--border-subtle)';
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {parentPath}
                      </span>
                      <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-main)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {note.title || 'Untitled Note'}
                      </h3>
                      <p
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--text-secondary)',
                          lineHeight: 1.45,
                          margin: '2px 0 0 0',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {note.plainText || 'No content yet. Click to start typing...'}
                      </p>
                    </div>

                    <footer
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        paddingTop: '8px',
                        borderTop: '1px solid var(--border-subtle)'
                      }}
                    >
                      <span className="tabular-nums" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                        {formatShortDate(note.updatedAt)}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {hasImprovements && (
                          <span className="badge badge-lime" style={{ fontSize: '0.68rem' }}>
                            <IconSparkles size={11} />
                            Prompts
                          </span>
                        )}
                        {isSubnote && (
                          <span className="badge" style={{ fontSize: '0.68rem' }}>
                            Sub-note
                          </span>
                        )}
                        {docsCount > 0 && (
                          <span className="badge" style={{ fontSize: '0.68rem' }}>
                            {docsCount} doc{docsCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
