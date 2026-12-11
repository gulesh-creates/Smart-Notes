import React, { useState, useEffect } from 'react';
import { GitHubCredential } from '@smartnotes/shared';
import { formatShortDateTime } from '../../utils/dateFormat';
import {
  IconGitHub,
  IconPlus,
  IconCopy,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconClock,
  IconTrash,
  IconEdit,
  IconSearch,
  IconShield
} from '../icons/Icons';
import { GitHubTokenModal } from '../modals/GitHubTokenModal';

export interface GitHubTokenManagerProps {
  credentials: GitHubCredential[];
  onSaveCredential: (cred: {
    id?: string;
    username: string;
    token: string;
    label?: string;
    expiresAt: number | null;
  }) => Promise<void>;
  onDeleteCredential: (id: string) => Promise<void>;
}

// Formats the live countdown in English
export function formatLiveCountdown(expiresAt: number | null, now: number): {
  text: string;
  status: 'active' | 'warning' | 'expired' | 'never';
  fullDetail: string;
} {
  if (expiresAt === null || expiresAt === undefined) {
    return {
      text: 'Never Expires',
      status: 'never',
      fullDetail: 'This personal access token does not have an expiration date.'
    };
  }

  const diff = expiresAt - now;

  if (diff <= 0) {
    const absDiff = Math.abs(diff);
    const daysAgo = Math.floor(absDiff / 86400000);
    const hoursAgo = Math.floor((absDiff % 86400000) / 3600000);
    const minsAgo = Math.floor((absDiff % 3600000) / 60000);

    let agoStr = '';
    if (daysAgo > 0) {
      agoStr = `${daysAgo} ${daysAgo === 1 ? 'day' : 'days'} ago`;
    } else if (hoursAgo > 0) {
      agoStr = `${hoursAgo} ${hoursAgo === 1 ? 'hour' : 'hours'} ago`;
    } else {
      agoStr = `${Math.max(1, minsAgo)} min ago`;
    }

    return {
      text: `Expired ${agoStr}`,
      status: 'expired',
      fullDetail: `Expired on ${new Date(expiresAt).toLocaleString('en-US')}`
    };
  }

  const seconds = Math.floor((diff / 1000) % 60);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  let countdownText = '';
  if (days > 0) {
    countdownText = `Expires in ${days}d ${hours}h ${minutes}m ${seconds}s`;
  } else if (hours > 0) {
    countdownText = `Expires in ${hours}h ${minutes}m ${seconds}s`;
  } else {
    countdownText = `Expires in ${minutes}m ${seconds}s`;
  }

  const isWarning = days < 7;
  return {
    text: countdownText,
    status: isWarning ? 'warning' : 'active',
    fullDetail: `Expires on ${new Date(expiresAt).toLocaleString('en-US')}`
  };
}

export const GitHubTokenManager: React.FC<GitHubTokenManagerProps> = ({
  credentials,
  onSaveCredential,
  onDeleteCredential
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'warning' | 'expired'>('all');
  const [now, setNow] = useState(Date.now());
  const [revealedTokenIds, setRevealedTokenIds] = useState<Set<string>>(new Set());
  const [copiedMap, setCopiedMap] = useState<Record<string, boolean>>({});
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCred, setEditingCred] = useState<GitHubCredential | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleCopy = (text: string, copyKey: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMap(prev => ({ ...prev, [copyKey]: true }));
    setTimeout(() => {
      setCopiedMap(prev => ({ ...prev, [copyKey]: false }));
    }, 1800);
  };

  const toggleReveal = (id: string) => {
    setRevealedTokenIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const maskToken = (token: string): string => {
    if (!token) return '••••••••••••••••••••••••';
    const prefix = token.slice(0, 6);
    const suffix = token.slice(-4);
    return `${prefix}••••••••••••${suffix}`;
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditingCred(null);
    setIsModalOpen(true);
  };

  const openEditModal = (cred: GitHubCredential) => {
    setModalMode('edit');
    setEditingCred(cred);
    setIsModalOpen(true);
  };

  const handleModalSave = async (data: {
    username: string;
    token: string;
    label?: string;
    expiresAt: number | null;
  }) => {
    await onSaveCredential({
      id: editingCred?.id,
      ...data
    });
  };

  const executeDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteCredential(id);
    } finally {
      setDeletingId(null);
      setConfirmingDeleteId(null);
    }
  };

  const filteredCredentials = credentials.filter(c => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      c.username.toLowerCase().includes(q) ||
      (c.label && c.label.toLowerCase().includes(q));

    if (!matchesSearch) return false;

    if (filterTab === 'all') return true;
    const cd = formatLiveCountdown(c.expiresAt, now);
    if (filterTab === 'active') return cd.status === 'active' || cd.status === 'never';
    if (filterTab === 'warning') return cd.status === 'warning';
    if (filterTab === 'expired') return cd.status === 'expired';
    return true;
  });

  const totalCount = credentials.length;
  const activeCount = credentials.filter(c => {
    const cd = formatLiveCountdown(c.expiresAt, now);
    return cd.status === 'active' || cd.status === 'never';
  }).length;
  const warningCount = credentials.filter(c => {
    const cd = formatLiveCountdown(c.expiresAt, now);
    return cd.status === 'warning';
  }).length;
  const expiredCount = credentials.filter(c => {
    const cd = formatLiveCountdown(c.expiresAt, now);
    return cd.status === 'expired';
  }).length;

  return (
    <div
      className="github-token-manager"
      style={{
        flex: 1,
        height: '100%',
        overflowY: 'auto',
        background: 'var(--bg-canvas)',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {/* Top Banner */}
      <div
        style={{
          padding: '24px 28px 20px 28px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-main)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <IconGitHub size={24} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
                  GitHub Accounts & Tokens
                </h1>
                <span className="badge badge-lime">Secure Vault</span>
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Store GitHub usernames & Personal Access Tokens with real-time expiration countdowns and one-click copy.
              </p>
            </div>
          </div>

          <button type="button" className="btn btn-primary" onClick={openCreateModal} style={{ minHeight: '38px' }}>
            <IconPlus size={15} />
            Add GitHub Token
          </button>
        </div>

        {/* Status Metrics Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span className="badge badge-synced tabular-nums" style={{ padding: '4px 12px' }}>
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--synced)' }} />
            Active: {activeCount}
          </span>

          <span className="badge badge-syncing tabular-nums" style={{ padding: '4px 12px' }}>
            <IconClock size={12} />
            Expiring Soon (&lt; 7d): {warningCount}
          </span>

          {expiredCount > 0 && (
            <span className="badge badge-danger tabular-nums" style={{ padding: '4px 12px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--danger)' }} />
              Expired: {expiredCount}
            </span>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, padding: '24px 28px 64px 28px', display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1120px', width: '100%', margin: '0 auto' }}>
        {/* Search & Filter Toolbar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', width: '320px', maxWidth: '100%' }}>
            <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none', display: 'flex' }}>
              <IconSearch size={14} />
            </span>
            <input
              type="text"
              className="input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by username or label..."
              style={{ paddingLeft: '36px', borderRadius: 'var(--radius-pill)', background: 'var(--bg-surface)', fontSize: '0.82rem' }}
            />
          </div>

          <div
            role="tablist"
            style={{
              display: 'inline-flex',
              padding: '4px',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              gap: '4px',
              flexWrap: 'wrap'
            }}
          >
            {(
              [
                { id: 'all', label: `All (${totalCount})` },
                { id: 'active', label: `Active (${activeCount})` },
                { id: 'warning', label: `Expiring (${warningCount})` },
                { id: 'expired', label: `Expired (${expiredCount})` }
              ] as const
            ).map(tab => {
              const isActive = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  style={{
                    border: 'none',
                    borderRadius: 'var(--radius-pill)',
                    background: isActive ? 'var(--lime-primary)' : 'transparent',
                    color: isActive ? 'var(--text-on-lime)' : 'var(--text-secondary)',
                    fontWeight: isActive ? 700 : 500,
                    fontSize: '0.74rem',
                    padding: '5px 12px',
                    cursor: 'pointer',
                    transition: 'all var(--transition-fast)'
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Credentials Grid or Empty State */}
        {filteredCredentials.length === 0 ? (
          <section
            style={{
              padding: '48px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '14px',
              background: 'var(--bg-surface)',
              borderRadius: 'var(--radius-card)',
              border: '1px dashed var(--border-medium)'
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: 'var(--bg-surface-elevated)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
              }}
            >
              <IconShield size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
                {searchQuery ? 'No matching GitHub credentials found' : 'No GitHub Accounts Saved Yet'}
              </h2>
              <p style={{ margin: '6px 0 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)', maxWidth: '420px', lineHeight: 1.5 }}>
                {searchQuery
                  ? 'Try adjusting your search query or switching filter tabs.'
                  : 'Store GitHub usernames and Personal Access Tokens locally & synced with cloud expiry countdowns.'}
              </p>
            </div>
            {!searchQuery && (
              <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                <IconPlus size={15} />
                Add GitHub Token
              </button>
            )}
          </section>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: '16px' }}>
            {filteredCredentials.map((cred) => {
              const countdown = formatLiveCountdown(cred.expiresAt, now);
              const isRevealed = revealedTokenIds.has(cred.id);
              const usernameCopyKey = `user-${cred.id}`;
              const tokenCopyKey = `token-${cred.id}`;
              const isUsernameCopied = Boolean(copiedMap[usernameCopyKey]);
              const isTokenCopied = Boolean(copiedMap[tokenCopyKey]);

              const statusBadgeClass =
                countdown.status === 'active'
                  ? 'badge-synced'
                  : countdown.status === 'warning'
                    ? 'badge-syncing'
                    : countdown.status === 'expired'
                      ? 'badge-danger'
                      : 'badge-offline';

              return (
                <article
                  key={cred.id}
                  style={{
                    background: 'var(--bg-surface-elevated)',
                    border: countdown.status === 'expired' ? '1px solid var(--danger-border)' : '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-card)',
                    padding: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px'
                  }}
                >
                  {/* Card Header: Label pill + Live Countdown + Edit/Delete */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: 'var(--radius-pill)',
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          color: 'var(--text-main)'
                        }}
                      >
                        {cred.label || cred.username}
                      </span>
                      <span className={`badge ${statusBadgeClass} tabular-nums`} style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                        {countdown.text}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon btn-sm"
                        title="Edit Credential"
                        aria-label="Edit Credential"
                        onClick={() => openEditModal(cred)}
                      >
                        <IconEdit size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon btn-sm"
                        title="Delete Credential"
                        aria-label="Delete Credential"
                        disabled={deletingId === cred.id}
                        onClick={() => setConfirmingDeleteId(prev => (prev === cred.id ? null : cred.id))}
                        style={{ color: 'var(--danger-text)' }}
                      >
                        <IconTrash size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Inline Delete Confirmation */}
                  {confirmingDeleteId === cred.id && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--danger-bg)',
                        border: '1px solid var(--danger-border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        flexWrap: 'wrap'
                      }}
                    >
                      <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--danger-text)' }}>
                        Delete "{cred.label || cred.username}" permanently?
                      </span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button type="button" className="btn btn-sm" onClick={() => setConfirmingDeleteId(null)} style={{ minHeight: '26px', fontSize: '0.72rem' }}>
                          Cancel
                        </button>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => executeDelete(cred.id)} disabled={deletingId === cred.id} style={{ minHeight: '26px', fontSize: '0.72rem' }}>
                          Confirm Delete
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Row 1: Username Box */}
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px'
                    }}
                  >
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8125rem', color: 'var(--text-main)', userSelect: 'all', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      @{cred.username}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleCopy(cred.username, usernameCopyKey)}
                      style={{
                        minHeight: '28px',
                        padding: '0 10px',
                        fontSize: '0.72rem',
                        borderRadius: 'var(--radius-sm)',
                        background: isUsernameCopied ? 'var(--lime-primary)' : 'var(--bg-surface-elevated)',
                        color: isUsernameCopied ? 'var(--text-on-lime)' : 'var(--text-secondary)',
                        flexShrink: 0
                      }}
                    >
                      {isUsernameCopied ? <IconCheck size={12} /> : <IconCopy size={12} />}
                      <span>{isUsernameCopied ? 'Copied!' : 'Copy Username'}</span>
                    </button>
                  </div>

                  {/* Row 2: Masked / Revealed Token Box */}
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-code)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px'
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.8125rem',
                        color: isRevealed ? 'var(--accent-text)' : 'var(--text-secondary)',
                        userSelect: 'all',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {isRevealed ? cred.token : maskToken(cred.token)}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon btn-sm"
                        onClick={() => toggleReveal(cred.id)}
                        title={isRevealed ? 'Hide Token' : 'Reveal Token'}
                        aria-label={isRevealed ? 'Hide Token' : 'Reveal Token'}
                      >
                        {isRevealed ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                      </button>

                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleCopy(cred.token, tokenCopyKey)}
                        style={{ minHeight: '28px', padding: '0 12px', fontSize: '0.72rem' }}
                      >
                        {isTokenCopied ? <IconCheck size={12} /> : <IconCopy size={12} />}
                        <span>{isTokenCopied ? 'Copied!' : 'Copy Token'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Footer */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-secondary)', paddingTop: '2px', flexWrap: 'wrap', gap: '6px' }}>
                    <span className="tabular-nums">
                      {cred.expiresAt ? `Expires ${formatShortDateTime(cred.expiresAt)}` : 'No expiration configured'}
                    </span>
                    <a
                      href="https://github.com/settings/tokens"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--accent-text)', textDecoration: 'none', fontWeight: 600 }}
                    >
                      Manage on GitHub
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <GitHubTokenModal
        isOpen={isModalOpen}
        mode={modalMode}
        initialData={editingCred}
        onClose={() => setIsModalOpen(false)}
        onSave={handleModalSave}
      />
    </div>
  );
};
