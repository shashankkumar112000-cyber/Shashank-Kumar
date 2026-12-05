import React from 'react';
import { BellRing, CalendarCheck2, ChevronRight, X } from 'lucide-react';
import type { ActivityReminderRecord } from '../types/vaani';
import { formatFinanceDate } from '../services/autopayRechargeParser';

interface ActivityHomeReminderCardsProps {
  reminders: ActivityReminderRecord[];
  onOpenActivities: () => void;
  onDismissReminder: (reminder: ActivityReminderRecord) => void;
}

export const ActivityHomeReminderCards: React.FC<ActivityHomeReminderCardsProps> = ({
  reminders,
  onOpenActivities,
  onDismissReminder,
}) => {
  // Surface only urgent overdue, same-day, due-date, or tomorrow (1-day advance) alerts on Home
  const homePriority = reminders.filter((r) => r.daysRemaining <= 1).slice(0, 2);
  if (homePriority.length === 0) return null;

  return (
    <section aria-label="Activity Reminders" className="space-y-3">
      {homePriority.map((rem) => {
        const isOverdue = rem.reminderType === 'overdue';
        const isToday = rem.daysRemaining === 0;
        const containerClasses = isOverdue
          ? 'bg-rose-50 hover:bg-rose-100/70 border-rose-200'
          : isToday
            ? 'bg-amber-50 hover:bg-amber-100/70 border-amber-200'
            : 'bg-teal-50/70 hover:bg-teal-100/70 border-teal-200';
        const badgeLabel = isOverdue
          ? `OVERDUE · ${Math.abs(rem.daysRemaining)}D`
          : isToday
            ? rem.reminderType === 'due_date'
              ? 'DUE TODAY'
              : 'TODAY'
            : 'TOMORROW';

        return (
          <div key={rem.id} className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismissReminder(rem);
              }}
              aria-label={`Dismiss ${rem.title} reminder from home`}
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenActivities}
              className={`w-full p-4 pr-12 rounded-3xl border text-left flex items-center justify-between gap-3 transition-colors ${containerClasses}`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  {isOverdue || isToday ? (
                    <BellRing
                      className={`w-5 h-5 ${isOverdue ? 'text-rose-700' : 'text-amber-700'}`}
                    />
                  ) : (
                    <CalendarCheck2 className="w-5 h-5 text-teal-700" />
                  )}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700">
                      MY ACTIVITIES · {badgeLabel}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {formatFinanceDate(rem.targetDateIso)}
                      {rem.scheduledTimeLabel ? ` · ${rem.scheduledTimeLabel}` : ''}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {rem.title} – {rem.serviceProvider}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-700 line-clamp-1">
                    {rem.requiredAction}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          </div>
        );
      })}
    </section>
  );
};
