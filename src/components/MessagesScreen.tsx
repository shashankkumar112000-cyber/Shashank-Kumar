import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Building2,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  HeartPulse,
  Landmark,
  Mail,
  Search,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import type {
  LanguageCode,
  MessageCategory,
  MessageHomeVisibilityFilter,
  MessageHomeVisibilityState,
  VaaniMessage,
} from '../types/vaani';
import { speakText, stopSpeaking } from '../services/voiceService';

interface MessagesScreenProps {
  messages: VaaniMessage[];
  selectedCategory: 'All' | MessageCategory;
  onSelectCategory: (cat: 'All' | MessageCategory) => void;
  language: LanguageCode;
  speechRate: number;
  savedMessageIds?: Set<string>;
  onToggleSaveMessage?: (messageId: string) => void;
  onMarkAsSpam?: (messageId: string) => void;
  homeVisibilityByMessageId?: Record<string, MessageHomeVisibilityState>;
  onToggleHomeVisibility?: (messageId: string) => void;
  onOpenMessage: (messageId: string) => void;
}

const CATEGORIES: Array<'All' | MessageCategory> = [
  'All',
  'Banking',
  'Bills',
  'Healthcare',
  'Government',
  'Other',
];

function getCategoryIcon(cat: MessageCategory) {
  switch (cat) {
    case 'Banking':
      return <Landmark className="w-5 h-5 text-teal-700" />;
    case 'Bills':
      return <FileText className="w-5 h-5 text-amber-800" />;
    case 'Healthcare':
      return <HeartPulse className="w-5 h-5 text-rose-700" />;
    case 'Government':
      return <Building2 className="w-5 h-5 text-sky-700" />;
    default:
      return <Mail className="w-5 h-5 text-slate-700" />;
  }
}

export const MessagesScreen: React.FC<MessagesScreenProps> = React.memo(({
  messages,
  selectedCategory,
  onSelectCategory,
  language,
  speechRate,
  savedMessageIds,
  onToggleSaveMessage,
  onMarkAsSpam,
  homeVisibilityByMessageId,
  onToggleHomeVisibility,
  onOpenMessage,
}) => {
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibilityFilter, setVisibilityFilter] =
    useState<MessageHomeVisibilityFilter>('all');

  const visibilityCounts = useMemo(() => {
    let visible = 0;
    let hidden = 0;
    if (homeVisibilityByMessageId) {
      for (const msg of messages) {
        const vis = homeVisibilityByMessageId[msg.id];
        if (!vis || !vis.isPrimaryNotificationMessage) continue;
        if (vis.status === 'visible') visible += 1;
        else if (vis.status === 'hidden') hidden += 1;
      }
    }
    return { all: messages.length, visible, hidden };
  }, [messages, homeVisibilityByMessageId]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<'All' | MessageCategory, number>();
    counts.set('All', messages.length);
    for (const msg of messages) {
      counts.set(msg.category, (counts.get(msg.category) ?? 0) + 1);
    }
    return counts;
  }, [messages]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((msg) => {
      if (visibilityFilter === 'visible') {
        const vis = homeVisibilityByMessageId?.[msg.id];
        if (!vis || !vis.isPrimaryNotificationMessage || vis.status !== 'visible') {
          return false;
        }
      } else if (visibilityFilter === 'hidden') {
        const vis = homeVisibilityByMessageId?.[msg.id];
        if (!vis || !vis.isPrimaryNotificationMessage || vis.status !== 'hidden') {
          return false;
        }
      }
      const matchesCat = selectedCategory === 'All' || msg.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        msg.title.toLowerCase().includes(q) ||
        msg.sender.toLowerCase().includes(q) ||
        msg.originalText.toLowerCase().includes(q)
      );
    });
  }, [messages, selectedCategory, searchQuery, visibilityFilter, homeVisibilityByMessageId]);

  const getSummaryPreview = (msg: VaaniMessage) => {
    if (language === 'hi') return msg.simpleExplanation.hi;
    if (language === 'en') return msg.simpleExplanation.en;
    return msg.simpleExplanation.hinglish;
  };

  const handleSelectVisibility = (next: MessageHomeVisibilityFilter) => {
    setVisibilityFilter(next);
    if (next !== 'all' && selectedCategory !== 'All') {
      onSelectCategory('All');
    }
  };

  return (
    <div className="space-y-4">
      {/* Search bar */}
      <div className="relative">
        <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search SBI, electricity, hospital, ration..."
          aria-label="Search messages"
          className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl bg-white border border-slate-200 text-base text-slate-900 placeholder:text-slate-400"
        />
      </div>

      {/* Category segmented filter tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Message categories"
      >
        {CATEGORIES.map((cat) => {
          const count = categoryCounts.get(cat) ?? 0;
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectCategory(cat)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Home Screen Notification Visibility Filter */}
      {homeVisibilityByMessageId && (
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Home Screen notification visibility filter"
          data-testid="messages-home-visibility-filter"
        >
          {(
            [
              { id: 'all', label: `All Messages (${visibilityCounts.all})` },
              {
                id: 'visible',
                label: `Visible on Home Screen (${visibilityCounts.visible})`,
              },
              {
                id: 'hidden',
                label: `Hidden from Home Screen (${visibilityCounts.hidden})`,
              },
            ] as Array<{ id: MessageHomeVisibilityFilter; label: string }>
          ).map((tab) => {
            const active = visibilityFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`visibility-filter-${tab.id}`}
                onClick={() => handleSelectVisibility(tab.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Message list */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center">
          <p className="text-base font-semibold text-slate-800">
            {visibilityFilter === 'hidden'
              ? 'No notifications are hidden from the Home Screen.'
              : visibilityFilter === 'visible'
                ? 'No notifications are currently visible on the Home Screen.'
                : `No messages found in ${selectedCategory}.`}
          </p>
          <p className="text-sm text-slate-600 mt-1">
            {visibilityFilter !== 'all'
              ? 'Switch back to All Messages to view every message, or dismiss/restore a Home Screen alert.'
              : 'Try clearing your search or switching back to All messages.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((msg) => {
            const homeVis = homeVisibilityByMessageId?.[msg.id];
            const showHomeControls = Boolean(
              homeVis && (homeVis.status === 'visible' || homeVis.status === 'hidden')
            );
            const isSaved = savedMessageIds?.has(msg.id) ?? false;

            return (
              <div
                key={msg.id}
                data-testid={`message-card-${msg.id}`}
                className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 hover:border-slate-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenMessage(msg.id)}
                    className="flex-1 text-left flex items-start gap-3.5 min-w-0"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                      {getCategoryIcon(msg.category)}
                    </div>
                    <div className="min-w-0 flex-1">
                      {/* Unboxed metadata line */}
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600">
                        <span>{msg.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{msg.isDemo ? `${msg.channel} (Demo)` : 'Gmail (Live)'}</span>
                        {msg.importance === 'urgent' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-rose-700 font-bold inline-flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Urgent
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="mt-1 text-base sm:text-lg font-bold text-slate-900">
                        {msg.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {msg.sender} · {msg.dateLabel}
                      </p>
                      {msg.sourceAccountEmail && (
                        <p className="text-xs font-semibold text-teal-800 mt-0.5">
                          Received in: {msg.sourceAccountEmail}
                        </p>
                      )}
                      <p className="mt-2 text-sm text-slate-700 line-clamp-2">
                        {getSummaryPreview(msg)}
                      </p>
                    </div>
                  </button>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    {onToggleSaveMessage && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSaveMessage(msg.id);
                        }}
                        aria-label={isSaved ? `Remove ${msg.title} from saved` : `Save ${msg.title}`}
                        aria-pressed={isSaved}
                        title={isSaved ? 'Saved — click to remove' : 'Save message'}
                        data-testid={`save-message-btn-${msg.id}`}
                        className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors ${
                          isSaved
                            ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                        }`}
                      >
                        <Bookmark
                          className={`w-5 h-5 ${
                            isSaved ? 'fill-amber-600 text-amber-700' : 'text-slate-600'
                          }`}
                        />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => speakText(getSummaryPreview(msg), language, speechRate)}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 flex items-center justify-center transition-colors"
                      aria-label={`Hear explanation for ${msg.title}`}
                      title="Hear aloud"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenMessage(msg.id)}
                      className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 text-slate-500 flex items-center justify-center"
                      aria-label={`Open ${msg.title}`}
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {(showHomeControls || onMarkAsSpam) && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-14">
                    {showHomeControls && homeVis ? (
                      <span
                        className={`text-xs font-bold inline-flex items-center gap-1.5 ${
                          homeVis.status === 'visible' ? 'text-teal-800' : 'text-slate-600'
                        }`}
                      >
                        {homeVis.status === 'visible' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-teal-700" />
                            <span>Status: Visible on Home Screen</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                            <span>Status: Hidden from Home Screen</span>
                          </>
                        )}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {isSaved ? 'Saved in Saved Messages' : ''}
                      </span>
                    )}

                    <div className="flex flex-wrap items-center gap-2 ml-auto">
                      {showHomeControls && homeVis && onToggleHomeVisibility && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleHomeVisibility(msg.id);
                          }}
                          data-testid={`message-card-toggle-${msg.id}`}
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            homeVis.status === 'visible'
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
                              : 'bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200'
                          }`}
                        >
                          {homeVis.status === 'visible' ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Hide from Home Screen</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>Show on Home Screen</span>
                            </>
                          )}
                        </button>
                      )}

                      {onMarkAsSpam && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMarkAsSpam(msg.id);
                          }}
                          data-testid={`mark-spam-btn-${msg.id}`}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-700 hover:text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Mark as Spam</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
