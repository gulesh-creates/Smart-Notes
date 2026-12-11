import React, { useState } from 'react';
import { Item, NoteBlock } from '@smartnotes/shared';
import { formatShortDateTime } from '../../utils/dateFormat';
import {
  IconCheck,
  IconTrash,
  IconEdit,
  IconCopy,
  IconSparkles,
  IconBug,
  IconCpu,
  IconLayoutGrid,
  IconPlus
} from '../icons/Icons';

export interface ImprovementPromptsTabProps {
  note: Item;
  onUpdateNote: (updated: Partial<Item>) => void;
  isMobile?: boolean;
}

export type ImprovementCategory = 'prompt' | 'bug' | 'feature' | 'improvement';

const CATEGORIES: {
  id: ImprovementCategory;
  label: string;
  shortLabel: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
}[] = [
  {
    id: 'prompt',
    label: 'Antigravity Prompt',
    shortLabel: 'Prompt',
    textColor: 'var(--accent-text)',
    bgColor: 'var(--accent-soft-bg)',
    borderColor: 'var(--accent-soft-border)'
  },
  {
    id: 'bug',
    label: 'Bug / Error',
    shortLabel: 'Bug',
    textColor: 'var(--danger-text)',
    bgColor: 'var(--danger-bg)',
    borderColor: 'var(--danger-border)'
  },
  {
    id: 'feature',
    label: 'Feature Request',
    shortLabel: 'Feature',
    textColor: '#3B82F6',
    bgColor: 'rgba(59, 130, 246, 0.14)',
    borderColor: 'rgba(59, 130, 246, 0.32)'
  },
  {
    id: 'improvement',
    label: 'UI Improvement',
    shortLabel: 'UI',
    textColor: '#8B5CF6',
    bgColor: 'rgba(139, 92, 246, 0.14)',
    borderColor: 'rgba(139, 92, 246, 0.32)'
  }
];

const renderCategoryIcon = (category: ImprovementCategory, size = 12) => {
  switch (category) {
    case 'bug':
      return <IconBug size={size} />;
    case 'feature':
      return <IconCpu size={size} />;
    case 'improvement':
      return <IconLayoutGrid size={size} />;
    case 'prompt':
    default:
      return <IconSparkles size={size} />;
  }
};

export const ImprovementPromptsTab: React.FC<ImprovementPromptsTabProps> = ({
  note,
  onUpdateNote,
  isMobile = false
}) => {
  const blocks: NoteBlock[] = Array.isArray(note.blocks) ? note.blocks : [];

  const [newTitle, setNewTitle] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ImprovementCategory>('prompt');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrompt, setEditPrompt] = useState('');
  const [editTitle, setEditTitle] = useState('');

  const improvementBlocks = blocks.filter(b => b.type === 'task_item');
  const activeItems = improvementBlocks.filter(b => !b.checked);
  const completedItems = improvementBlocks.filter(b => Boolean(b.checked));

  const saveBlocks = (newBlocks: NoteBlock[]) => {
    onUpdateNote({ blocks: newBlocks });
  };

  const handleAddImprovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrompt.trim() && !newTitle.trim()) return;

    const titleText = newTitle.trim() || newPrompt.trim().substring(0, 60);
    const promptText = newPrompt.trim() || titleText;

    const newBlock: NoteBlock = {
      id: `imp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      type: 'task_item',
      checked: false,
      content: promptText,
      meta: {
        title: titleText,
        category: selectedCategory,
        createdAt: Date.now(),
        completedAt: null
      }
    };

    const nonTaskBlocks = blocks.filter(b => b.type !== 'task_item');
    const updatedTasks = [newBlock, ...improvementBlocks];
    saveBlocks([...nonTaskBlocks, ...updatedTasks]);

    setNewTitle('');
    setNewPrompt('');
  };

  const handleToggleCheck = (id: string) => {
    const nonTaskBlocks = blocks.filter(b => b.type !== 'task_item');
    const updatedTasks = improvementBlocks.map(item => {
      if (item.id === id) {
        const nextChecked = !item.checked;
        return {
          ...item,
          checked: nextChecked,
          meta: {
            ...item.meta,
            completedAt: nextChecked ? Date.now() : null
          }
        };
      }
      return item;
    });

    saveBlocks([...nonTaskBlocks, ...updatedTasks]);
  };

  const handleDeleteItem = (id: string) => {
    const updated = blocks.filter(b => b.id !== id);
    saveBlocks(updated);
  };

  const handleCopyPrompt = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.warn('Clipboard copy failed:', err);
    }
  };

  const handleStartEdit = (item: NoteBlock) => {
    setEditingId(item.id);
    setEditTitle((item.meta?.title as string) || '');
    setEditPrompt(item.content || '');
  };

  const handleSaveEdit = (id: string) => {
    const updated = blocks.map(b => {
      if (b.id === id) {
        return {
          ...b,
          content: editPrompt.trim() || b.content,
          meta: {
            ...b.meta,
            title: editTitle.trim() || b.meta?.title
          }
        };
      }
      return b;
    });

    saveBlocks(updated);
    setEditingId(null);
  };

  const renderImprovementCard = (item: NoteBlock, isCompleted: boolean) => {
    const categoryId = (item.meta?.category as ImprovementCategory) || 'prompt';
    const catObj = CATEGORIES.find(c => c.id === categoryId) || CATEGORIES[0];
    const title = (item.meta?.title as string) || item.content.substring(0, 50);
    const createdAt = item.meta?.createdAt as number | undefined;
    const isCopied = copiedId === item.id;
    const isEditing = editingId === item.id;

    return (
      <article
        key={item.id}
        style={{
          background: isCompleted ? 'var(--bg-canvas)' : 'var(--bg-surface-elevated)',
          border: isCompleted ? '1px dashed var(--border-subtle)' : '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
          padding: isMobile ? '14px' : '16px',
          opacity: isCompleted ? 0.65 : 1,
          transition: 'opacity var(--transition-normal), border-color var(--transition-fast)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1, minWidth: 0 }}>
            <button
              type="button"
              onClick={() => handleToggleCheck(item.id)}
              style={{
                marginTop: '2px',
                width: '20px',
                height: '20px',
                borderRadius: '6px',
                border: isCompleted ? '1px solid var(--lime-primary)' : '1.5px solid var(--border-medium)',
                background: isCompleted ? 'var(--lime-primary)' : 'var(--bg-surface)',
                color: 'var(--text-on-lime)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'all var(--transition-fast)'
              }}
              title={isCompleted ? 'Restore to Pending' : 'Mark Completed'}
              aria-label={isCompleted ? 'Mark incomplete' : 'Mark complete'}
            >
              {isCompleted && <IconCheck size={13} strokeWidth={2.5} />}
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    color: isCompleted ? 'var(--text-secondary)' : 'var(--text-main)',
                    textDecoration: isCompleted ? 'line-through' : 'none',
                    wordBreak: 'break-word'
                  }}
                >
                  {title}
                </span>

                <span
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-pill)',
                    color: catObj.textColor,
                    background: catObj.bgColor,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    flexShrink: 0
                  }}
                >
                  {renderCategoryIcon(categoryId, 11)}
                  <span>{catObj.label}</span>
                </span>
              </div>

              {createdAt && (
                <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
                  {formatShortDateTime(createdAt)}
                </span>
              )}
            </div>
          </div>

          {!isCompleted && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handleCopyPrompt(item.id, item.content)}
                style={{
                  height: '30px',
                  padding: '0 12px',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  background: isCopied ? 'var(--lime-primary)' : 'var(--bg-surface)',
                  color: isCopied ? 'var(--text-on-lime)' : 'var(--text-main)',
                  border: isCopied ? '1px solid rgba(16, 28, 19, 0.2)' : '1px solid var(--border-subtle)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
                title="Copy prompt text to clipboard"
              >
                {isCopied ? <IconCheck size={12} /> : <IconCopy size={12} />}
                <span>{isCopied ? 'Copied!' : 'Copy Prompt'}</span>
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => handleStartEdit(item)}
                title="Edit Prompt"
                aria-label="Edit prompt"
              >
                <IconEdit size={13} />
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => handleDeleteItem(item.id)}
                title="Delete Prompt"
                aria-label="Delete prompt"
                style={{ color: 'var(--text-secondary)' }}
              >
                <IconTrash size={13} />
              </button>
            </div>
          )}
        </div>

        {/* Monospace Terminal-Styled Prompt Box */}
        {isEditing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <input
              type="text"
              className="input"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Improvement title..."
            />
            <textarea
              className="input"
              value={editPrompt}
              onChange={(e) => setEditPrompt(e.target.value)}
              rows={4}
              style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', resize: 'vertical' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn btn-sm" onClick={() => setEditingId(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleSaveEdit(item.id)}>
                Save Changes
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              background: isCompleted ? 'var(--bg-surface)' : 'var(--bg-code)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '12px 14px',
              color: isCompleted ? 'var(--text-secondary)' : 'var(--text-main)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.8125rem',
              lineHeight: 1.6,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              maxHeight: '280px',
              overflowY: 'auto',
              textDecoration: isCompleted ? 'line-through' : 'none'
            }}
          >
            {item.content}
          </div>
        )}
      </article>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Summary Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          paddingTop: '6px'
        }}
      >
        <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
          Project Improvements & Prompts
        </h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="badge badge-syncing tabular-nums">{activeItems.length} Pending</span>
          <span className="badge tabular-nums">{completedItems.length} Completed</span>
        </div>
      </div>

      {/* Composer Card */}
      <form
        onSubmit={handleAddImprovement}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          padding: isMobile ? '14px' : '18px',
          background: 'var(--bg-surface-elevated)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-card)'
        }}
      >
        {/* Segmented Category Pills */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {CATEGORIES.map(cat => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: isSelected ? '1px solid transparent' : '1px solid var(--border-subtle)',
                  background: isSelected
                    ? cat.id === 'prompt'
                      ? 'var(--lime-primary)'
                      : cat.bgColor
                    : 'var(--bg-surface)',
                  color: isSelected
                    ? cat.id === 'prompt'
                      ? 'var(--text-on-lime)'
                      : cat.textColor
                    : cat.textColor,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  transition: 'all var(--transition-fast)'
                }}
              >
                {renderCategoryIcon(cat.id, 13)}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        <input
          type="text"
          className="input"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Summary title (e.g. Fix offline PDF ink alignment on zoom)..."
          style={{ background: 'var(--bg-surface)' }}
        />

        <textarea
          className="input"
          value={newPrompt}
          onChange={(e) => setNewPrompt(e.target.value)}
          placeholder="Write the exact AI prompt, stack trace, or implementation spec..."
          rows={3}
          style={{
            background: 'var(--bg-code)',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.82rem',
            lineHeight: 1.55,
            resize: 'vertical'
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
            Stored locally & synced inside note metadata
          </span>
          <button type="submit" className="btn btn-primary btn-sm" style={{ padding: '7px 16px', fontWeight: 700 }}>
            <IconPlus size={14} />
            Add Prompt
          </button>
        </div>
      </form>

      {/* Active Improvements Section */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {activeItems.map(item => renderImprovementCard(item, false))}

        {activeItems.length === 0 && (
          <div
            style={{
              padding: '28px 16px',
              textAlign: 'center',
              background: 'var(--bg-surface-elevated)',
              borderRadius: 'var(--radius-card)',
              border: '1px dashed var(--border-medium)',
              color: 'var(--text-secondary)',
              fontSize: '0.84rem'
            }}
          >
            All active prompts are completed. Add a new prompt above to track upcoming work.
          </div>
        )}
      </div>

      {/* Completed Improvements Section */}
      {completedItems.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)', flexShrink: 0 }}>
              Completed ({completedItems.length})
            </span>
            <div style={{ height: '1px', flex: 1, background: 'var(--border-subtle)' }} />
          </div>

          {completedItems.map(item => renderImprovementCard(item, true))}
        </div>
      )}
    </div>
  );
};
