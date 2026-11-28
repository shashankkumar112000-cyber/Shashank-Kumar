import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  ChevronRight,
  FileText,
  HeartPulse,
  Landmark,
  Mail,
  Search,
  Volume2,
} from 'lucide-react';
import type { LanguageCode, MessageCategory, VaaniMessage } from '../types/vaani';
import { speakText } from '../services/voiceService';

interface MessagesScreenProps {
  messages: VaaniMessage[];
  selectedCategory: 'All' | MessageCategory;
  onSelectCategory: (cat: 'All' | MessageCategory) => void;
  language: LanguageCode;
  speechRate: number;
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

export const MessagesScreen: React.FC<MessagesScreenProps> = ({
  messages,
  selectedCategory,
  onSelectCategory,
  language,
  speechRate,
  onOpenMessage,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = messages.filter((msg) => {
    const matchesCat = selectedCategory === 'All' || msg.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      msg.title.toLowerCase().includes(q) ||
      msg.sender.toLowerCase().includes(q) ||
      msg.originalText.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const getSummaryPreview = (msg: VaaniMessage) => {
    if (language === 'hi') return msg.simpleExplanation.hi;
    if (language === 'en') return msg.simpleExplanation.en;
    return msg.simpleExplanation.hinglish;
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
          const count =
            cat === 'All'
              ? messages.length
              : messages.filter((m) => m.category === cat).length;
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

      {/* Message list */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center">
          <p className="text-base font-semibold text-slate-800">
            No messages found in {selectedCategory}.
          </p>
          <p className="text-sm text-slate-600 mt-1">
            Try clearing your search or switching back to All messages.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((msg) => (
            <div
              key={msg.id}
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
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
