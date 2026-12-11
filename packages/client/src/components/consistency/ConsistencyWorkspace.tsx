import React, { useState, useEffect } from 'react';
import { ConsistencyVault } from '@smartnotes/shared';
import { dbGetConsistencyVault } from '../../storage/consistencyDb';
import { TodayDashboard } from './TodayDashboard';
import { PriorityManager } from './PriorityManager';
import { FocusTimerView } from './FocusTimerView';
import { BreakTimerSuite } from './BreakTimerSuite';
import { ConsistencyCalendarView } from './ConsistencyCalendarView';
import { InsightsView } from './InsightsView';
import { focusTimerEngine } from './FocusTimerEngine';
import { formatShortDate } from '../../utils/dateFormat';
import {
  IconTarget,
  IconFlame,
  IconBarChart,
  IconClock,
  IconCoffee,
  IconCalendar,
  IconSun
} from '../icons/Icons';

export type ConsistencyTab = 'today' | 'priorities' | 'focus' | 'break' | 'calendar' | 'insights';

export interface ConsistencyWorkspaceProps {
  onSyncVault?: (vault: ConsistencyVault) => void;
  initialTab?: ConsistencyTab;
  initialActivityId?: string | null;
}

export const ConsistencyWorkspace: React.FC<ConsistencyWorkspaceProps> = ({
  onSyncVault,
  initialTab = 'today',
  initialActivityId = null
}) => {
  const [activeTab, setActiveTab] = useState<ConsistencyTab>(initialTab);
  const [vault, setVault] = useState<ConsistencyVault | null>(null);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(initialActivityId);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    dbGetConsistencyVault().then(v => {
      if (mounted) {
        setVault(v);
        setLoading(false);
      }
    });

    const unsubscribeTimer = focusTimerEngine.subscribeSessionSaved(updatedVault => {
      if (mounted) {
        handleVaultUpdated(updatedVault);
      }
    });

    return () => {
      mounted = false;
      unsubscribeTimer();
    };
  }, []);

  const handleVaultUpdated = (updatedVault: ConsistencyVault) => {
    setVault(updatedVault);
    if (onSyncVault) {
      onSyncVault(updatedVault);
    }
  };

  const handleStartFocus = (activityId: string) => {
    setSelectedActivityId(activityId);
    setActiveTab('focus');
  };

  const handleJumpToDate = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setActiveTab('today');
  };

  if (loading || !vault) {
    return (
      <div
        className="consistency-module-workspace"
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          width: '100%',
          background: 'var(--bg-canvas)'
        }}
      >
        <div
          style={{
            height: '52px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-subtle)',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}
        >
          <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: 'var(--bg-surface-elevated)' }} />
          <div style={{ height: '16px', width: '110px', background: 'var(--bg-surface-elevated)', borderRadius: '4px' }} />
        </div>
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            color: 'var(--text-secondary)',
            fontSize: '0.86rem'
          }}
        >
          <div
            style={{
              width: '28px',
              height: '28px',
              border: '2.5px solid var(--accent-text)',
              borderTopColor: 'transparent',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite'
            }}
          />
          <span>Loading Consistency Tracker...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="consistency-module-workspace"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        overflowY: 'auto',
        background: 'var(--bg-canvas)'
      }}
    >
      {/* Top 52px Sticky Sub-Navigation Header */}
      <div
        className="no-scrollbar"
        style={{
          height: '52px',
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-subtle)',
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexShrink: 0,
          position: 'sticky',
          top: 0,
          zIndex: 100,
          overflowX: 'auto'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', height: '100%', minWidth: 'max-content' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <IconFlame size={17} color="var(--warning)" />
            <h1 style={{ fontWeight: 700, fontSize: '1.02rem', color: 'var(--text-main)', margin: 0 }}>
              Consistency
            </h1>
          </div>

          <nav
            aria-label="Consistency sections"
            className="no-scrollbar"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              height: '100%'
            }}
          >
            {[
              { id: 'today', label: 'Today', icon: IconSun },
              { id: 'priorities', label: 'Priorities', icon: IconTarget },
              { id: 'focus', label: 'Focus Timer', icon: IconClock },
              { id: 'break', label: 'Break Timer', icon: IconCoffee },
              { id: 'calendar', label: 'Calendar', icon: IconCalendar },
              { id: 'insights', label: 'Insights', icon: IconBarChart }
            ].map(tab => {
              const isActive = activeTab === tab.id;
              const TabIcon = tab.icon;

              return (
                <button
                  key={tab.id}
                  type="button"
                  style={{
                    height: '100%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '0 12px',
                    border: 'none',
                    borderBottom: isActive ? '2px solid var(--accent-text)' : '2px solid transparent',
                    background: 'transparent',
                    color: isActive ? 'var(--accent-text)' : 'var(--text-secondary)',
                    fontWeight: isActive ? 700 : 500,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    transition: 'color var(--transition-fast), border-color var(--transition-fast)'
                  }}
                  onClick={() => setActiveTab(tab.id as ConsistencyTab)}
                >
                  <TabIcon size={14} color={isActive ? 'var(--accent-text)' : 'currentColor'} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <span
          className="tabular-nums"
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.72rem',
            color: 'var(--text-secondary)',
            flexShrink: 0
          }}
        >
          {formatShortDate(Date.now())}
        </span>
      </div>

      {/* Main Workspace Body */}
      <div style={{ flex: 1, paddingBottom: '56px' }}>
        {activeTab === 'today' && (
          <TodayDashboard
            vault={vault}
            onVaultUpdated={handleVaultUpdated}
            onStartFocus={handleStartFocus}
            initialDateKey={selectedDateKey || undefined}
          />
        )}
        {activeTab === 'priorities' && (
          <PriorityManager
            vault={vault}
            onVaultUpdated={handleVaultUpdated}
            onStartFocus={handleStartFocus}
          />
        )}
        {activeTab === 'focus' && (
          <FocusTimerView
            vault={vault}
            selectedActivityId={selectedActivityId}
            onSessionFinished={() => {
              dbGetConsistencyVault().then(handleVaultUpdated);
            }}
          />
        )}
        {activeTab === 'break' && <BreakTimerSuite />}
        {activeTab === 'calendar' && (
          <ConsistencyCalendarView
            vault={vault}
            onVaultUpdated={handleVaultUpdated}
            onJumpToDate={handleJumpToDate}
          />
        )}
        {activeTab === 'insights' && (
          <InsightsView
            vault={vault}
            onVaultUpdated={handleVaultUpdated}
          />
        )}
      </div>
    </div>
  );
};
