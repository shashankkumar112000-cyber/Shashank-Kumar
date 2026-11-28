import React, { useMemo, useState } from 'react';
import { Calendar, ChevronRight, Newspaper, RefreshCw, Search, X } from 'lucide-react';
import type { GmailConnectionMode, NewsletterItem } from '../types/vaani';
import {
  formatDateKeyLabel,
  getLocalDateKey,
  getOffsetDateKey,
  sortReverseChronological,
} from '../services/newsletterClient';

export type NewsletterDatePreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | '2_days'
  | '3_days'
  | '4_days'
  | '5_days'
  | 'custom';

interface NewsletterScreenProps {
  gmailMode: GmailConnectionMode;
  connectedGmailEmails: string[];
  newsletters: NewsletterItem[];
  newslettersLoading: boolean;
  newslettersError: string | null;
  activeDateFilter: NewsletterDatePreset;
  customDateKey: string;
  customDateSearchResults: NewsletterItem[] | null;
  customDateSearchLoading: boolean;
  onSelectPresetFilter: (preset: Exclude<NewsletterDatePreset, 'custom'>) => void;
  onSearchCalendarDate: (dateKey: string) => void;
  onClearDateFilter: () => void;
  onRefreshLiveNewsletters: () => void;
  onOpenNewsletter: (newsletterId: string) => void;
}

const DATE_PRESETS: Array<{
  id: Exclude<NewsletterDatePreset, 'custom'>;
  label: string;
  daysAgo: number | null;
}> = [
  { id: 'all', label: 'All', daysAgo: null },
  { id: 'today', label: 'Today', daysAgo: 0 },
  { id: 'yesterday', label: 'Yesterday', daysAgo: 1 },
  { id: '2_days', label: '2 Days Ago', daysAgo: 2 },
  { id: '3_days', label: '3 Days Ago', daysAgo: 3 },
  { id: '4_days', label: '4 Days Ago', daysAgo: 4 },
  { id: '5_days', label: '5 Days Ago', daysAgo: 5 },
];

const CardImageBelowHeading: React.FC<{ src?: string; alt: string }> = ({
  src,
  alt,
}) => {
  const [hidden, setHidden] = useState(false);

  if (!src || hidden) {
    return null;
  }

  return (
    <div className="w-full max-h-52 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setHidden(true)}
        className="w-full h-44 sm:h-48 object-cover"
      />
    </div>
  );
};

export const NewsletterScreen: React.FC<NewsletterScreenProps> = ({
  gmailMode,
  connectedGmailEmails,
  newsletters,
  newslettersLoading,
  newslettersError,
  activeDateFilter,
  customDateKey,
  customDateSearchResults,
  customDateSearchLoading,
  onSelectPresetFilter,
  onSearchCalendarDate,
  onClearDateFilter,
  onRefreshLiveNewsletters,
  onOpenNewsletter,
}) => {
  const todayKey = getLocalDateKey();
  const [calendarInput, setCalendarInput] = useState(customDateKey || todayKey);

  const displayedNewsletters = useMemo(() => {
    if (activeDateFilter === 'custom') {
      const source =
        customDateSearchResults ??
        newsletters.filter((n) => n.dateKey === customDateKey);
      return sortReverseChronological(source);
    }

    const presetMeta = DATE_PRESETS.find((p) => p.id === activeDateFilter);
    if (!presetMeta || presetMeta.daysAgo === null) {
      return sortReverseChronological(newsletters);
    }

    const targetDateKey = getOffsetDateKey(presetMeta.daysAgo);
    return sortReverseChronological(
      newsletters.filter((n) => n.dateKey === targetDateKey)
    );
  }, [activeDateFilter, customDateKey, customDateSearchResults, newsletters]);

  const activeHeadingLabel = useMemo(() => {
    if (activeDateFilter === 'custom' && customDateKey) {
      return `Newsletters · ${formatDateKeyLabel(customDateKey)}`;
    }
    const presetMeta = DATE_PRESETS.find((p) => p.id === activeDateFilter);
    if (!presetMeta || presetMeta.daysAgo === null) {
      return 'All Subscribed Newsletters';
    }
    return `${presetMeta.label} · ${formatDateKeyLabel(
      getOffsetDateKey(presetMeta.daysAgo)
    )}`;
  }, [activeDateFilter, customDateKey]);

  const isLoading =
    activeDateFilter === 'custom' ? customDateSearchLoading : newslettersLoading;

  return (
    <div className="space-y-5">
      {/* Top Section: Heading, Subtitle, Date Filters & Calendar Search */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <Newspaper className="w-6 h-6 text-amber-800" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Newsletter Padhein
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                All your subscribed newsletters, organised in one place.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {gmailMode === 'oauth_live' && connectedGmailEmails.length > 0
                  ? `Connected Gmail (${connectedGmailEmails.join(', ')}) + sample newsletters`
                  : 'Preloaded sample newsletters · Gmail can be linked anytime in Connected Accounts'}
              </p>
            </div>
          </div>

          {gmailMode === 'oauth_live' && (
            <button
              type="button"
              onClick={onRefreshLiveNewsletters}
              disabled={newslettersLoading}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${newslettersLoading ? 'animate-spin' : ''}`}
              />
              <span>{newslettersLoading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          )}
        </div>

        {/* Selectable Date Filters */}
        <div className="space-y-2 pt-1">
          <p className="text-xs font-semibold text-slate-600">Filter by Date</p>
          <div className="flex flex-wrap items-center gap-2">
            {DATE_PRESETS.map((preset) => {
              const active = activeDateFilter === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPresetFilter(preset.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Calendar / Date Picker Search */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (calendarInput) {
              onSearchCalendarDate(calendarInput);
            }
          }}
          className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5"
        >
          <label
            htmlFor="newsletter-calendar-picker"
            className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mr-1"
          >
            <Calendar className="w-4 h-4 text-teal-700" />
            <span>Select Date:</span>
          </label>
          <input
            id="newsletter-calendar-picker"
            type="date"
            value={calendarInput}
            max={todayKey}
            onChange={(e) => {
              const nextDate = e.target.value;
              setCalendarInput(nextDate);
              if (nextDate) {
                onSearchCalendarDate(nextDate);
              }
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
          />
          <button
            type="submit"
            disabled={!calendarInput || customDateSearchLoading}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>{customDateSearchLoading ? 'Searching...' : 'Search Date'}</span>
          </button>
          {activeDateFilter !== 'all' && (
            <button
              type="button"
              onClick={onClearDateFilter}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <X className="w-4 h-4" />
              <span>Show All</span>
            </button>
          )}
        </form>
      </section>

      {newslettersError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-900">
          {newslettersError}
        </div>
      )}

      {/* Vertically Organised Rectangular Newsletter Cards */}
      <section aria-label="Newsletter List" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
            {activeHeadingLabel}
          </h3>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {displayedNewsletters.length}{' '}
            {displayedNewsletters.length === 1 ? 'newsletter' : 'newsletters'}
          </span>
        </div>

        {isLoading ? (
          <div className="p-6 rounded-3xl bg-white border border-slate-200 text-sm text-slate-600 text-center">
            Loading newsletters...
          </div>
        ) : displayedNewsletters.length === 0 ? (
          <div className="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
            <p className="text-base font-bold text-slate-900">
              No newsletters received on this date.
            </p>
            <p className="text-sm text-slate-600">
              Select another date filter above or tap Show All to browse recent issues.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {displayedNewsletters.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenNewsletter(item.id)}
                className="w-full p-5 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex flex-col gap-3 transition-colors"
              >
                {/* 1. Headline at top + 2. Publication/Sender + Date received */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                      {item.subject}
                    </h4>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-slate-600">
                      <span className="text-teal-800 font-bold">
                        {item.senderName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {item.dateLabel} · {item.timeLabel}
                      </span>
                      {item.category && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500">{item.category}</span>
                        </>
                      )}
                      {item.sourceAccountEmail && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-teal-800">
                            Received in: {item.sourceAccountEmail}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 mt-1" />
                </div>

                {/* 3. Image below heading (only when available, zero empty placeholder) */}
                <CardImageBelowHeading
                  src={item.thumbnailUrl}
                  alt={`${item.senderName} — ${item.subject}`}
                />

                {/* 4. Short preview */}
                {item.snippet && (
                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {item.snippet}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
