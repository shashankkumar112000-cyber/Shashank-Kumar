import React, { useEffect, useMemo } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import type { DeadlineStatus, DeadlineTask, LanguageCode } from '../types/vaani';
import { speakText, stopSpeaking } from '../services/voiceService';

interface DeadlinesScreenProps {
  deadlines: DeadlineTask[];
  filter: 'all' | DeadlineStatus;
  onChangeFilter: (filter: 'all' | DeadlineStatus) => void;
  language: LanguageCode;
  speechRate: number;
  onToggleComplete: (taskId: string) => void;
  onOpenMessage: (messageId: string) => void;
}

const FILTERS: Array<{ id: 'all' | DeadlineStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'due_today', label: 'Due Today' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
];

export const DeadlinesScreen: React.FC<DeadlinesScreenProps> = React.memo(({
  deadlines,
  filter,
  onChangeFilter,
  language,
  speechRate,
  onToggleComplete,
  onOpenMessage,
}) => {
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const {
    completedCount,
    remainingCount,
    overdueCount,
    dueTodayCount,
    upcomingCount,
  } = useMemo(() => {
    let completed = 0;
    let remaining = 0;
    let overdue = 0;
    let dueToday = 0;
    let upcoming = 0;
    for (const d of deadlines) {
      if (d.completed) {
        completed += 1;
      } else {
        remaining += 1;
        if (d.dueCategory === 'overdue') overdue += 1;
        else if (d.dueCategory === 'due_today') dueToday += 1;
        else if (d.dueCategory === 'upcoming') upcoming += 1;
      }
    }
    return {
      completedCount: completed,
      remainingCount: remaining,
      overdueCount: overdue,
      dueTodayCount: dueToday,
      upcomingCount: upcoming,
    };
  }, [deadlines]);

  const filtered = useMemo(
    () =>
      deadlines.filter((d) => {
        if (filter === 'all') return true;
        if (filter === 'completed') return d.completed;
        return !d.completed && d.dueCategory === filter;
      }),
    [deadlines, filter]
  );

  const getCountForTab = (tabId: 'all' | DeadlineStatus) => {
    switch (tabId) {
      case 'all':
        return deadlines.length;
      case 'completed':
        return completedCount;
      case 'overdue':
        return overdueCount;
      case 'due_today':
        return dueTodayCount;
      case 'upcoming':
        return upcomingCount;
      default:
        return 0;
    }
  };

  const getStatusLabel = (task: DeadlineTask) => {
    if (task.completed) {
      return {
        text: 'Completed',
        className: 'text-emerald-800',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-700" />,
      };
    }
    if (task.dueCategory === 'overdue') {
      return {
        text: 'Overdue',
        className: 'text-rose-700',
        icon: <AlertCircle className="w-4 h-4 text-rose-700" />,
      };
    }
    if (task.dueCategory === 'due_today') {
      return {
        text: 'Due Today',
        className: 'text-amber-800',
        icon: <Clock className="w-4 h-4 text-amber-800" />,
      };
    }
    return {
      text: 'Upcoming',
      className: 'text-sky-800',
      icon: <Calendar className="w-4 h-4 text-sky-700" />,
    };
  };

  return (
    <div className="space-y-4">
      {/* Live Summary Banner */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums">
            {completedCount} completed · {remainingCount} remaining
          </p>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            {overdueCount} overdue · {dueTodayCount} due today · Tasks update only when you mark them done
          </p>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Deadline status filters"
      >
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeFilter(f.id)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {f.label} ({getCountForTab(f.id)})
            </button>
          );
        })}
      </div>

      {/* Deadline Cards */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center">
          <p className="text-base font-bold text-slate-800">
            No tasks in this category.
          </p>
          <p className="text-sm text-slate-600 mt-1">
            Switch to All to see all tracked deadlines from your demo messages.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((task) => {
            const status = getStatusLabel(task);
            const displayTitle =
              language === 'hi' ? task.titleHi : task.title;
            const displaySummary =
              language === 'hi' ? task.actionSummaryHi : task.actionSummary;

            return (
              <div
                key={task.id}
                className={`p-5 rounded-3xl border transition-colors ${
                  task.completed
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                {/* Unboxed metadata row */}
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className={`inline-flex items-center gap-1 ${status.className}`}>
                    {status.icon}
                    <span>{status.text}</span>
                  </span>
                  <span className="text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-600 font-medium">{task.sourceName}</span>
                </div>

                <h3
                  className={`mt-2 text-lg font-bold ${
                    task.completed ? 'line-through text-slate-500' : 'text-slate-900'
                  }`}
                >
                  {displayTitle}
                </h3>

                <p className="mt-1 text-sm font-semibold text-slate-700">
                  {task.completed
                    ? task.completedAtLabel || 'Marked completed by you'
                    : task.deadlineLabel}
                </p>

                <p className="mt-2 text-sm text-slate-600">{displaySummary}</p>

                {/* Action controls */}
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleComplete(task.id)}
                    className={`min-h-[46px] px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 transition-colors ${
                      task.completed
                        ? 'bg-white hover:bg-slate-100 border border-slate-300 text-slate-800'
                        : 'bg-teal-700 hover:bg-teal-800 text-white'
                    }`}
                  >
                    {task.completed ? (
                      <>
                        <RotateCcw className="w-4 h-4" />
                        <span>Reopen Task</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark Completed</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        `${displayTitle}. ${task.deadlineLabel}. ${displaySummary}`,
                        language,
                        speechRate
                      )
                    }
                    className="min-h-[46px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm flex items-center gap-2 transition-colors"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Hear</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenMessage(task.linkedMessageId)}
                    className="min-h-[46px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-sm flex items-center gap-2 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open Message</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
