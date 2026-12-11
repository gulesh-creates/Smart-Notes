import React, { useEffect, useState } from 'react';
import { focusTimerEngine, FocusTimerSnapshot } from './FocusTimerEngine';
import { IconPlay, IconPause, IconMaximize } from '../icons/Icons';

export interface FocusTimerFloatingBarProps {
  onOpenFocusView: () => void;
}

export const FocusTimerFloatingBar: React.FC<FocusTimerFloatingBarProps> = ({ onOpenFocusView }) => {
  const [snapshot, setSnapshot] = useState<FocusTimerSnapshot>(focusTimerEngine.getSnapshot());

  useEffect(() => {
    return focusTimerEngine.subscribe(setSnapshot);
  }, []);

  if (snapshot.status === 'IDLE' || snapshot.status === 'SESSION_COMPLETED') {
    return null;
  }

  const mins = Math.floor(snapshot.stageRemainingSeconds / 60);
  const secs = snapshot.stageRemainingSeconds % 60;
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isPaused = snapshot.status === 'FOCUS_PAUSED' || snapshot.status === 'BREAK_PAUSED';
  const isCheckpoint = snapshot.status === 'FOCUS_CHECKPOINT';
  const isBreak = snapshot.stage === 'break';

  return (
    <div
      role="region"
      aria-label="Active focus timer mini-bar"
      className="paper-highlight"
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 2200,
        background: 'var(--bg-surface)',
        border: '1px solid var(--accent-soft-border)',
        borderRadius: 'var(--radius-pill)',
        padding: '8px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        cursor: 'pointer'
      }}
      onClick={onOpenFocusView}
      title="Open Focus Timer"
    >
      <span
        className={!isPaused ? 'pulse-dot' : undefined}
        style={{
          width: '9px',
          height: '9px',
          borderRadius: '50%',
          background: isPaused ? 'var(--warning)' : isCheckpoint ? 'var(--info)' : 'var(--lime-primary)',
          flexShrink: 0
        }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)' }}>
          {snapshot.activityTitle || 'Focus Session'}
        </span>
        <span className="badge badge-lime" style={{ fontSize: '0.68rem' }}>
          {isBreak ? 'Rest' : isCheckpoint ? 'Done' : `Stage ${snapshot.stage}`}
        </span>
      </div>

      <span
        className="tabular-nums"
        style={{
          fontFamily: 'var(--font-mono)',
          fontWeight: 700,
          fontSize: '0.88rem',
          color: isCheckpoint ? 'var(--accent-text)' : 'var(--text-main)'
        }}
      >
        {isCheckpoint ? 'Done!' : timeFormatted}
      </span>

      <div style={{ display: 'flex', gap: '4px' }} onClick={(e) => e.stopPropagation()}>
        {!isCheckpoint && (
          <button
            type="button"
            className="btn btn-primary btn-icon btn-sm"
            style={{ width: '28px', height: '28px', minHeight: '28px', borderRadius: '50%' }}
            onClick={() => {
              if (isPaused) focusTimerEngine.resume();
              else focusTimerEngine.pause();
            }}
            title={isPaused ? 'Resume' : 'Pause'}
            aria-label={isPaused ? 'Resume' : 'Pause'}
          >
            {isPaused ? <IconPlay size={12} /> : <IconPause size={12} />}
          </button>
        )}

        <button
          type="button"
          className="btn btn-icon btn-sm"
          style={{ width: '28px', height: '28px', minHeight: '28px', borderRadius: '50%' }}
          onClick={onOpenFocusView}
          title="Expand Focus Timer"
          aria-label="Expand Focus Timer"
        >
          <IconMaximize size={13} />
        </button>
      </div>
    </div>
  );
};
