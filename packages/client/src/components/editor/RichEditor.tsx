import React, { useRef, useEffect, useState, useCallback } from 'react';
import DOMPurify from 'dompurify';
import { Item, MediaAnnotationRecord } from '@smartnotes/shared';
import { formatShortDate } from '../../utils/dateFormat';
import {
  IconChecklist,
  IconListBullet,
  IconListNumber,
  IconQuote,
  IconCode,
  IconLink,
  IconHighlighter,
  IconUndo,
  IconRedo,
  IconImage,
  IconFileUp,
  IconPdf,
  IconPen,
  IconTrash,
  IconZoomIn,
  IconZoomOut,
  IconPlus,
  IconNote,
  IconChevronRight,
  IconPin,
  IconFolderInput,
  IconRestore
} from '../icons/Icons';
import { renderPdfPageToCanvas } from '../../pdf/pdfViewer';
import { AnnotationOverlay } from '../annotations/AnnotationOverlay';
import { dbGetAsset, StoredAssetRecord } from '../../storage/db';
import { ImprovementPromptsTab } from './ImprovementPromptsTab';

export interface RichEditorProps {
  note: Item;
  breadcrumbs: Array<{ id: string | null; title: string; kind: 'root' | 'folder' | 'note' }>;
  childNotes: Item[];
  localSaveState: 'saving' | 'saved' | 'error';
  cloudSyncState: 'synced' | 'pending' | 'offline' | 'conflict';
  onUpdateNote: (updated: Partial<Item>) => void;
  onNavigateBreadcrumb: (id: string | null) => void;
  onSelectChildNote: (id: string) => void;
  onCreateChildNote: () => void;
  onAttachAsset: (file: File) => void;
  onDeleteAsset: (assetId: string) => void;
  onSaveAnnotation: (annotation: MediaAnnotationRecord) => void;
  onDeleteNote?: (id: string) => void;
  onTogglePin?: (id: string) => void;
  onMoveNote?: (id: string) => void;
  onRestoreNote?: (id: string) => void;
  isMobile?: boolean;
}

export const RichEditor: React.FC<RichEditorProps> = ({
  note,
  breadcrumbs,
  childNotes,
  onUpdateNote,
  onNavigateBreadcrumb,
  onSelectChildNote,
  onCreateChildNote,
  onAttachAsset,
  onDeleteAsset,
  onSaveAnnotation,
  onDeleteNote,
  onTogglePin,
  onMoveNote,
  onRestoreNote,
  isMobile
}) => {
  const isMobileView = isMobile !== undefined ? isMobile : (typeof window !== 'undefined' ? window.innerWidth < 860 : false);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeAnnotationAssetId, setActiveAnnotationAssetId] = useState<string | null>(null);
  const [loadedAssets, setLoadedAssets] = useState<Map<string, StoredAssetRecord>>(new Map());
  const [editorTab, setEditorTab] = useState<'content' | 'improvements'>('content');

  // Link popover state (replaces window.prompt)
  const [isLinkInputOpen, setIsLinkInputOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('https://');
  const savedSelectionRef = useRef<Range | null>(null);

  // Active formatting indicator state
  const [activeFormats, setActiveFormats] = useState<{
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strikeThrough: boolean;
    unorderedList: boolean;
    orderedList: boolean;
  }>({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    unorderedList: false,
    orderedList: false
  });

  const pendingPromptsCount = (note.blocks || []).filter(b => b.type === 'task_item' && !b.checked).length;
  const totalPromptsCount = (note.blocks || []).filter(b => b.type === 'task_item').length;

  // Reset tab to content when switching notes cleanly
  useEffect(() => {
    setEditorTab('content');
    setIsLinkInputOpen(false);
  }, [note.id]);

  // Load binary assets from IndexedDB
  useEffect(() => {
    let isMounted = true;
    const loadAssets = async () => {
      const assetMap = new Map<string, StoredAssetRecord>();
      for (const assetId of note.assetIds || []) {
        const record = await dbGetAsset(assetId);
        if (record && isMounted) {
          assetMap.set(assetId, record);
        }
      }
      if (isMounted) setLoadedAssets(assetMap);
    };
    loadAssets();
    return () => { isMounted = false; };
  }, [note.assetIds]);

  const attachChecklistListeners = useCallback(() => {
    if (!bodyRef.current) return;
    const checkboxes = bodyRef.current.querySelectorAll<HTMLInputElement>('.task-checkbox');
    checkboxes.forEach(cb => {
      cb.onchange = () => {
        const taskItem = cb.closest('.task-item');
        if (taskItem) {
          taskItem.classList.toggle('completed', cb.checked);
          if (cb.checked) {
            cb.setAttribute('checked', 'checked');
          } else {
            cb.removeAttribute('checked');
          }
        }
        handleBodyChange();
      };
    });
  }, []);

  // Sync contentHtml to editable body on note change
  useEffect(() => {
    if (bodyRef.current && bodyRef.current.innerHTML !== note.contentHtml) {
      bodyRef.current.innerHTML = note.contentHtml || '';
      attachChecklistListeners();
    }
  }, [note.id, attachChecklistListeners]);

  const refreshActiveFormats = useCallback(() => {
    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strikeThrough: document.queryCommandState('strikeThrough'),
        unorderedList: document.queryCommandState('insertUnorderedList'),
        orderedList: document.queryCommandState('insertOrderedList')
      });
    } catch {
      // Ignore queryCommandState errors in non-editable contexts
    }
  }, []);

  const handleBodyChange = () => {
    if (!bodyRef.current) return;
    const rawHtml = bodyRef.current.innerHTML;
    const cleanHtml = DOMPurify.sanitize(rawHtml, {
      ADD_TAGS: ['input'],
      ADD_ATTR: ['type', 'checked', 'class']
    });
    const plainText = (bodyRef.current.textContent || '').trim();
    onUpdateNote({ contentHtml: cleanHtml, plainText });
    refreshActiveFormats();
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateNote({ title: e.target.value });
  };

  const exec = (cmd: string, val: string | null = null) => {
    if (note.isDeleted) return;
    document.execCommand(cmd, false, val ?? undefined);
    if (bodyRef.current) bodyRef.current.focus();
    handleBodyChange();
  };

  const insertChecklist = () => {
    if (note.isDeleted) return;
    const html = `<div class="task-item"><input type="checkbox" class="task-checkbox" style="width:16px;height:16px;margin-top:4px;accent-color:#B9F32A;" /> <span class="task-text" contenteditable="true" spellcheck="false">Checklist item</span></div><p><br/></p>`;
    document.execCommand('insertHTML', false, html);
    attachChecklistListeners();
    handleBodyChange();
  };

  const toggleHighlight = () => {
    if (note.isDeleted) return;
    const currentBg = document.queryCommandValue('hiliteColor');
    const isHighlighted = currentBg && currentBg !== 'transparent' && currentBg !== 'rgba(0, 0, 0, 0)';
    exec('hiliteColor', isHighlighted ? 'transparent' : 'rgba(185, 243, 42, 0.35)');
  };

  const handleOpenLinkInput = () => {
    if (note.isDeleted) return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedSelectionRef.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkUrlInput('https://');
    setIsLinkInputOpen(prev => !prev);
  };

  const handleApplyLink = (e: React.FormEvent) => {
    e.preventDefault();
    const url = linkUrlInput.trim();
    if (url && savedSelectionRef.current) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(savedSelectionRef.current);
      if (savedSelectionRef.current.collapsed) {
        exec('insertHTML', `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
      } else {
        exec('createLink', url);
      }
    }
    setIsLinkInputOpen(false);
    savedSelectionRef.current = null;
  };

  const triggerFileUpload = (type: 'image' | 'pdf') => {
    if (note.isDeleted) return;
    if (fileInputRef.current) {
      fileInputRef.current.accept = type === 'image' ? 'image/*' : 'application/pdf';
      fileInputRef.current.click();
    }
  };

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onAttachAsset(file);
      e.target.value = '';
    }
  };

  return (
    <div className="rich-editor-container" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: 'var(--bg-canvas)' }}>
      {/* Hidden File Input */}
      <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={onFileInputChange} />

      {/* Top Editor Utility Bar: Breadcrumb Trail + Pin / Move / Trash (NO duplicate sync badges) */}
      {!isMobileView && (
        <div
          className="editor-nav-header"
          style={{
            height: '44px',
            padding: '0 24px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexShrink: 0
          }}
        >
          <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', color: 'var(--text-secondary)', minWidth: 0, overflow: 'hidden' }}>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.id || 'root'}>
                  {idx > 0 && <IconChevronRight size={13} color="var(--text-tertiary)" />}
                  <button
                    type="button"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: isLast ? 'var(--text-main)' : 'var(--text-secondary)',
                      fontWeight: isLast ? 600 : 500,
                      cursor: isLast ? 'default' : 'pointer',
                      padding: '2px 5px',
                      borderRadius: '4px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                    onClick={() => !isLast && onNavigateBreadcrumb(crumb.id)}
                  >
                    {crumb.title}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>

          {/* Right: Pin Toggle, Move, Delete */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            {note.isDeleted && onRestoreNote && (
              <button
                type="button"
                className="btn btn-sm"
                style={{ color: 'var(--accent-text)', height: '28px', minHeight: '28px', fontSize: '0.74rem' }}
                onClick={() => onRestoreNote(note.id)}
              >
                <IconRestore size={13} />
                Restore Note
              </button>
            )}

            {!note.isDeleted && onTogglePin && (
              <button
                type="button"
                onClick={() => onTogglePin(note.id)}
                title={note.isPinned ? 'Unpin note' : 'Pin note'}
                aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  height: '28px',
                  padding: '0 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  background: note.isPinned ? 'var(--accent-soft-bg)' : 'transparent',
                  color: note.isPinned ? 'var(--accent-text)' : 'var(--text-secondary)',
                  transition: 'all var(--transition-fast)'
                }}
              >
                <IconPin size={13} />
                <span>{note.isPinned ? 'Pinned' : 'Pin'}</span>
              </button>
            )}

            {!note.isDeleted && onMoveNote && (
              <button
                type="button"
                className="editor-tool-btn"
                onClick={() => onMoveNote(note.id)}
                title="Move Note to Folder"
                aria-label="Move Note"
              >
                <IconFolderInput size={14} />
              </button>
            )}

            {!note.isDeleted && onDeleteNote && (
              <button
                type="button"
                className="editor-tool-btn"
                style={{ color: 'var(--text-secondary)' }}
                onMouseEnter={e => {
                  e.currentTarget.style.color = 'var(--danger-text)';
                  e.currentTarget.style.background = 'var(--danger-bg)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.color = 'var(--text-secondary)';
                  e.currentTarget.style.background = 'transparent';
                }}
                onClick={() => onDeleteNote(note.id)}
                title="Move to Trash"
                aria-label="Move to Trash"
              >
                <IconTrash size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Flat Borderless Formatting Toolbar (Document tab only) */}
      {editorTab === 'content' && !note.isDeleted && (
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div
            className="editor-formatting-toolbar"
            style={{
              padding: isMobileView ? '6px 10px' : '6px 24px',
              borderBottom: '1px solid var(--border-subtle)',
              background: 'var(--toolbar-bg)',
              display: 'flex',
              alignItems: 'center',
              gap: '3px',
              flexWrap: isMobileView ? 'nowrap' : 'wrap',
              overflowX: isMobileView ? 'auto' : 'visible'
            }}
          >
            <button type="button" className="editor-tool-btn" onClick={() => exec('formatBlock', '<h1>')} title="Heading 1">H1</button>
            <button type="button" className="editor-tool-btn" onClick={() => exec('formatBlock', '<h2>')} title="Heading 2">H2</button>
            <button type="button" className="editor-tool-btn" onClick={() => exec('formatBlock', '<h3>')} title="Heading 3">H3</button>
            <button type="button" className="editor-tool-btn" onClick={() => exec('formatBlock', '<p>')} title="Body Text">Text</button>

            <span style={{ width: '1px', height: '16px', background: 'var(--border-subtle)', margin: '0 4px', flexShrink: 0 }} />

            <button type="button" className={`editor-tool-btn ${activeFormats.bold ? 'active' : ''}`} onClick={() => exec('bold')} title="Bold" aria-label="Bold">
              <strong>B</strong>
            </button>
            <button type="button" className={`editor-tool-btn ${activeFormats.italic ? 'active' : ''}`} onClick={() => exec('italic')} title="Italic" aria-label="Italic">
              <em>I</em>
            </button>
            <button type="button" className={`editor-tool-btn ${activeFormats.underline ? 'active' : ''}`} onClick={() => exec('underline')} title="Underline" aria-label="Underline">
              <u>U</u>
            </button>
            <button type="button" className={`editor-tool-btn ${activeFormats.strikeThrough ? 'active' : ''}`} onClick={() => exec('strikeThrough')} title="Strikethrough" aria-label="Strikethrough">
              <s>S</s>
            </button>
            <button type="button" className="editor-tool-btn" onClick={toggleHighlight} title="Highlight Selection" aria-label="Highlight">
              <IconHighlighter size={14} />
            </button>

            <span style={{ width: '1px', height: '16px', background: 'var(--border-subtle)', margin: '0 4px', flexShrink: 0 }} />

            <button type="button" className={`editor-tool-btn ${activeFormats.unorderedList ? 'active' : ''}`} onClick={() => exec('insertUnorderedList')} title="Bullet List" aria-label="Bullet List">
              <IconListBullet size={14} />
            </button>
            <button type="button" className={`editor-tool-btn ${activeFormats.orderedList ? 'active' : ''}`} onClick={() => exec('insertOrderedList')} title="Numbered List" aria-label="Numbered List">
              <IconListNumber size={14} />
            </button>
            <button type="button" className="editor-tool-btn" onClick={insertChecklist} title="Checklist" aria-label="Checklist">
              <IconChecklist size={14} />
            </button>
            <button type="button" className="editor-tool-btn" onClick={() => exec('formatBlock', '<blockquote>')} title="Blockquote" aria-label="Blockquote">
              <IconQuote size={14} />
            </button>
            <button type="button" className="editor-tool-btn" onClick={() => exec('formatBlock', '<pre>')} title="Code Block" aria-label="Code Block">
              <IconCode size={14} />
            </button>
            <button type="button" className={`editor-tool-btn ${isLinkInputOpen ? 'active' : ''}`} onClick={handleOpenLinkInput} title="Insert Link" aria-label="Insert Link">
              <IconLink size={14} />
            </button>

            <span style={{ width: '1px', height: '16px', background: 'var(--border-subtle)', margin: '0 4px', flexShrink: 0 }} />

            <button type="button" className="editor-tool-btn" onClick={() => exec('undo')} title="Undo" aria-label="Undo">
              <IconUndo size={14} />
            </button>
            <button type="button" className="editor-tool-btn" onClick={() => exec('redo')} title="Redo" aria-label="Redo">
              <IconRedo size={14} />
            </button>

            <span style={{ width: '1px', height: '16px', background: 'var(--border-subtle)', margin: '0 4px', flexShrink: 0 }} />

            <button type="button" className="editor-tool-btn" onClick={() => triggerFileUpload('image')} title="Attach Image" aria-label="Attach Image">
              <IconImage size={14} />
            </button>
            <button type="button" className="editor-tool-btn" onClick={() => triggerFileUpload('pdf')} title="Attach PDF" aria-label="Attach PDF">
              <IconFileUp size={14} />
            </button>
          </div>

          {/* Inline Link Input Popover */}
          {isLinkInputOpen && (
            <form
              onSubmit={handleApplyLink}
              style={{
                position: 'absolute',
                top: '44px',
                left: isMobileView ? '12px' : '24px',
                zIndex: 40,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-md)',
                padding: '8px 10px',
                boxShadow: 'var(--shadow-md)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <input
                type="url"
                autoFocus
                className="input"
                value={linkUrlInput}
                onChange={e => setLinkUrlInput(e.target.value)}
                placeholder="https://example.com"
                style={{ width: '220px', padding: '5px 10px', fontSize: '0.78rem' }}
              />
              <button type="submit" className="btn btn-primary btn-sm" style={{ minHeight: '28px', padding: '2px 10px' }}>
                Apply
              </button>
              <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: '28px', padding: '2px 8px' }} onClick={() => setIsLinkInputOpen(false)}>
                Cancel
              </button>
            </form>
          )}
        </div>
      )}

      {/* Ergonomic Scrollable Document Canvas (max-width: 780px centered) */}
      <div
        className="editor-scroll-body"
        style={{
          flex: 1,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          padding: isMobileView ? '0' : '28px 32px 64px 32px',
          background: isMobileView ? 'var(--bg-surface)' : 'var(--bg-canvas)'
        }}
      >
        <div
          className="document-paper paper-highlight"
          style={{
            background: 'var(--bg-surface)',
            border: isMobileView ? 'none' : '1px solid var(--border-subtle)',
            borderRadius: isMobileView ? 0 : 'var(--radius-card)',
            padding: isMobileView ? '18px 16px 96px 16px' : '36px 44px',
            minHeight: isMobileView ? '100%' : '560px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            width: '100%',
            maxWidth: isMobileView ? '100%' : '780px',
            margin: isMobileView ? '0' : '0 auto'
          }}
        >
          {/* Mobile subtle breadcrumb */}
          {isMobileView && breadcrumbs.length > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: 'var(--text-secondary)', overflowX: 'auto', whiteSpace: 'nowrap' }}>
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.id || 'root'}>
                  {idx > 0 && <span style={{ opacity: 0.5 }}>/</span>}
                  <span style={{ fontWeight: idx === breadcrumbs.length - 1 ? 600 : 400, color: idx === breadcrumbs.length - 1 ? 'var(--text-main)' : 'inherit' }}>
                    {crumb.title}
                  </span>
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Header: Editable Title, Metadata, & Segmented Pill Tabs */}
          <header style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <input
              type="text"
              className="note-title-input"
              value={note.title}
              onChange={handleTitleChange}
              readOnly={note.isDeleted}
              placeholder="Untitled Note"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              data-gramm="false"
              data-enable-grammarly="false"
              style={{
                fontSize: isMobileView ? '1.45rem' : '2rem',
                fontWeight: 800,
                letterSpacing: '-0.025em',
                lineHeight: 1.25,
                color: 'var(--text-main)',
                border: 'none',
                outline: 'none',
                background: 'transparent',
                width: '100%'
              }}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              <span className="tabular-nums">Last edited {formatShortDate(note.updatedAt)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>v{note.version}</span>
            </div>

            {/* Segmented Pill Tab Bar: [ Document ] & [ Improvements & Prompts ] */}
            <div style={{ paddingTop: '6px' }}>
              <div
                role="tablist"
                aria-label="Note view mode"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '4px',
                  borderRadius: 'var(--radius-pill)',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  gap: '4px'
                }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorTab === 'content'}
                  onClick={() => setEditorTab('content')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 'var(--radius-pill)',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: editorTab === 'content' ? 700 : 500,
                    background: editorTab === 'content' ? 'var(--lime-primary)' : 'transparent',
                    color: editorTab === 'content' ? 'var(--text-on-lime)' : 'var(--text-secondary)',
                    transition: 'all var(--transition-fast)'
                  }}
                >
                  Document
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={editorTab === 'improvements'}
                  onClick={() => setEditorTab('improvements')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 'var(--radius-pill)',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: editorTab === 'improvements' ? 700 : 500,
                    background: editorTab === 'improvements' ? 'var(--lime-primary)' : 'transparent',
                    color: editorTab === 'improvements' ? 'var(--text-on-lime)' : 'var(--text-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    transition: 'all var(--transition-fast)'
                  }}
                >
                  <span>Improvements & Prompts</span>
                  {totalPromptsCount > 0 && (
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: '0.68rem',
                        padding: '1px 7px',
                        borderRadius: 'var(--radius-pill)',
                        background: editorTab === 'improvements' ? 'rgba(12, 17, 14, 0.14)' : 'var(--bg-surface)',
                        color: editorTab === 'improvements' ? 'var(--text-on-lime)' : 'var(--text-secondary)',
                        fontWeight: 600
                      }}
                    >
                      {pendingPromptsCount > 0 ? `${pendingPromptsCount} pending` : totalPromptsCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </header>

          {editorTab === 'improvements' ? (
            <ImprovementPromptsTab note={note} onUpdateNote={onUpdateNote} isMobile={isMobileView} />
          ) : (
            <>
              {/* Rich Content Body */}
              <div
                ref={bodyRef}
                contentEditable={!note.isDeleted}
                suppressContentEditableWarning
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                data-gramm="false"
                data-enable-grammarly="false"
                className="note-rich-body"
                onInput={handleBodyChange}
                onKeyUp={refreshActiveFormats}
                onMouseUp={refreshActiveFormats}
                style={{
                  flex: 1,
                  outline: 'none',
                  minHeight: '220px'
                }}
              />

              {/* Embedded Binary Media Attachments */}
              {note.assetIds && note.assetIds.length > 0 && (
                <div className="attachments-list" style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Attachments & Documents ({note.assetIds.length})
                  </div>

                  {note.assetIds.map(assetId => {
                    const asset = loadedAssets.get(assetId);
                    if (!asset) return null;
                    const isPdf = asset.mimeType === 'application/pdf' || asset.filename.endsWith('.pdf');
                    const annotation = (note.mediaAnnotations || []).find(a => a.assetId === assetId);

                    return (
                      <AttachmentItemCard
                        key={assetId}
                        asset={asset}
                        isPdf={isPdf}
                        annotation={annotation}
                        isAnnotating={activeAnnotationAssetId === assetId}
                        onStartAnnotation={() => setActiveAnnotationAssetId(assetId)}
                        onSaveAnnotation={(anno) => {
                          onSaveAnnotation(anno);
                          setActiveAnnotationAssetId(null);
                        }}
                        onCloseAnnotation={() => setActiveAnnotationAssetId(null)}
                        onDelete={() => onDeleteAsset(assetId)}
                      />
                    );
                  })}
                </div>
              )}

              {/* Child Notes (Sub-pages) Section */}
              <div className="child-notes-section" style={{ marginTop: '16px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)', minWidth: 0 }}>
                    <IconNote size={15} color="var(--accent-text)" />
                    <span>{isMobileView ? 'Sub-pages' : 'Child Notes & Sub-pages'}</span>
                    <span className="badge badge-lime tabular-nums">{childNotes.length}</span>
                  </div>
                  {!note.isDeleted && (
                    <button type="button" className="btn btn-sm btn-primary" onClick={onCreateChildNote} style={{ fontSize: '0.74rem', minHeight: '28px', padding: '3px 12px', flexShrink: 0 }}>
                      <IconPlus size={13} />
                      Add Sub-Note
                    </button>
                  )}
                </div>

                <div className="child-notes-grid" style={{ display: 'grid', gridTemplateColumns: isMobileView ? '1fr' : 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
                  {childNotes.length === 0 ? (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', gridColumn: '1/-1', background: 'var(--bg-surface-elevated)', padding: '12px 14px', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border-medium)' }}>
                      No nested child notes yet. Click "Add Sub-Note" to nest sub-pages inside this note.
                    </div>
                  ) : (
                    childNotes.map(child => (
                      <div
                        key={child.id}
                        role="button"
                        tabIndex={0}
                        className="child-note-card"
                        style={{
                          background: 'var(--bg-surface-elevated)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-card)',
                          padding: '12px 14px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          transition: 'background-color var(--transition-fast)'
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-surface-hover)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-surface-elevated)')}
                        onClick={() => onSelectChildNote(child.id)}
                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectChildNote(child.id)}
                      >
                        <div style={{ flex: 1, minWidth: 0, paddingRight: '8px' }}>
                          <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {child.title || 'Untitled Note'}
                          </div>
                          <div className="tabular-nums" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            Edited {formatShortDate(child.updatedAt)}
                          </div>
                        </div>
                        <IconChevronRight size={15} color="var(--text-secondary)" />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface AttachmentCardProps {
  asset: StoredAssetRecord;
  isPdf: boolean;
  annotation?: MediaAnnotationRecord;
  isAnnotating: boolean;
  onStartAnnotation: () => void;
  onSaveAnnotation: (anno: MediaAnnotationRecord) => void;
  onCloseAnnotation: () => void;
  onDelete: () => void;
}

const AttachmentItemCard: React.FC<AttachmentCardProps> = ({
  asset,
  isPdf,
  annotation,
  isAnnotating,
  onStartAnnotation,
  onSaveAnnotation,
  onCloseAnnotation,
  onDelete
}) => {
  const [url, setUrl] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1.0);
  const [viewSize, setViewSize] = useState<{ width: number; height: number }>({ width: 600, height: 400 });
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(asset.blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [asset.blob]);

  useEffect(() => {
    if (!isPdf || !pdfCanvasRef.current) return;
    let isMounted = true;

    const render = async () => {
      const arrayBuf = await asset.blob.arrayBuffer();
      if (!isMounted || !pdfCanvasRef.current) return;
      const res = await renderPdfPageToCanvas(arrayBuf, currentPage, pdfCanvasRef.current, zoom);
      if (isMounted) {
        setTotalPages(res.totalPages);
        setViewSize({ width: res.viewportWidth, height: res.viewportHeight });
      }
    };
    render();

    return () => { isMounted = false; };
  }, [isPdf, asset.blob, currentPage, zoom]);

  const onImgLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    setViewSize({
      width: e.currentTarget.clientWidth,
      height: e.currentTarget.clientHeight
    });
  };

  return (
    <div
      className="attachment-card"
      style={{
        background: 'var(--bg-surface-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-card)',
        overflow: 'hidden'
      }}
    >
      <div
        style={{
          padding: '10px 14px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', minWidth: 0 }}>
          {isPdf ? <IconPdf size={16} color="var(--accent-text)" /> : <IconImage size={16} color="var(--accent-text)" />}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{asset.filename}</span>
          <span className="badge badge-lime">{isPdf ? 'PDF' : 'IMAGE'}</span>
          <span className="tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
            {Math.round(asset.byteLength / 1024)} KB
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button type="button" className="btn btn-sm btn-primary" style={{ minHeight: '28px' }} onClick={onStartAnnotation}>
            <IconPen size={13} />
            Annotate
          </button>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onDelete} style={{ color: 'var(--danger-text)' }} title="Remove Attachment">
            <IconTrash size={14} />
          </button>
        </div>
      </div>

      <div
        className="attachment-stage"
        style={{
          position: 'relative',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          background: 'var(--bg-canvas)',
          padding: '16px',
          minHeight: '240px',
          overflow: 'auto'
        }}
      >
        <div style={{ position: 'relative', display: 'inline-block' }}>
          {isPdf ? (
            <canvas ref={pdfCanvasRef} style={{ display: 'block', maxWidth: '100%' }} />
          ) : (
            <img src={url} alt={asset.filename} style={{ maxWidth: '100%', height: 'auto', display: 'block' }} onLoad={onImgLoad} />
          )}

          <AnnotationOverlay
            mediaId={asset.id}
            pageIndex={currentPage}
            isEditing={isAnnotating}
            targetWidth={viewSize.width}
            targetHeight={viewSize.height}
            initialAnnotation={annotation}
            onSave={onSaveAnnotation}
            onClose={onCloseAnnotation}
          />
        </div>
      </div>

      {isPdf && (
        <div
          style={{
            padding: '8px 14px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            flexWrap: 'wrap'
          }}
        >
          <button
            type="button"
            className="btn btn-sm"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span className="tabular-nums" style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          >
            Next
          </button>

          <span style={{ width: '1px', height: '16px', background: 'var(--border-subtle)', margin: '0 2px' }} />

          <button type="button" className="btn btn-icon btn-sm" onClick={() => setZoom(z => Math.max(0.5, z - 0.25))} title="Zoom Out">
            <IconZoomOut size={14} />
          </button>
          <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{Math.round(zoom * 100)}%</span>
          <button type="button" className="btn btn-icon btn-sm" onClick={() => setZoom(z => Math.min(2.0, z + 0.25))} title="Zoom In">
            <IconZoomIn size={14} />
          </button>
        </div>
      )}
    </div>
  );
};
