import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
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
import { speakText, stopSpeaking } from '../services/voiceService';

interface SavedMessagesScreenProps {
  messages: VaaniMessage[];
  language: LanguageCode;
  speechRate: number;
  onRemoveSaved: (messageId: string) => void;
  onOpenMessage: (messageId: string) => void;
  onOpenMereMessages: () => void;
}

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

export const SavedMessagesScreen: React.FC<SavedMessagesScreenProps> = React.memo(({
  messages,
  language,
  speechRate,
  onRemoveSaved,
  onOpenMessage,
  onOpenMereMessages,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const getSummaryPreview = (msg: VaaniMessage) => {
    if (language === 'hi') return msg.simpleExplanation.hi;
    if (language === 'en') return msg.simpleExplanation.en;
    return msg.simpleExplanation.hinglish;
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (msg) =>
        msg.title.toLowerCase().includes(q) ||
        msg.sender.toLowerCase().includes(q) ||
        msg.originalText.toLowerCase().includes(q) ||
        msg.category.toLowerCase().includes(q)
    );
  }, [messages, searchQuery]);

  return (
    <div className="space-y-4">
      <section className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <Bookmark className="w-5 h-5 text-amber-700 fill-amber-600" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Saved Messages
            </h2>
            <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
              {messages.length} {messages.length === 1 ? 'message' : 'messages'} saved for quick access anytime.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenMereMessages}
          className="min-h-[42px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
        >
          Browse Mere Messages
        </button>
      </section>

      {messages.length > 0 && (
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved messages..."
            aria-label="Search saved messages"
            className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl bg-white border border-slate-200 text-base text-slate-900 placeholder:text-slate-400"
          />
        </div>
      )}

      {messages.length === 0 ? (
        <section
          className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3"
          data-testid="saved-messages-empty"
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
            <Bookmark className="w-6 h-6 text-amber-700" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            No saved messages yet
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Tap the bookmark icon on any message inside Mere Messages to keep important tickets, bills, receipts, or reminders within easy reach.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenMereMessages}
              className="min-h-[44px] px-5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors"
            >
              Open Mere Messages
            </button>
          </div>
        </section>
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center">
          <p className="text-base font-semibold text-slate-800">
            No saved messages match “{searchQuery}”.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((msg) => (
            <div
              key={msg.id}
              data-testid={`saved-message-card-${msg.id}`}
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
                    <p className="mt-2 text-sm text-slate-700 line-clamp-2">
                      {getSummaryPreview(msg)}
                    </p>
                  </div>
                </button>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRemoveSaved(msg.id)}
                    aria-label={`Remove ${msg.title} from Saved Messages`}
                    aria-pressed={true}
                    title="Remove from Saved"
                    data-testid={`unsave-message-btn-${msg.id}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center transition-colors"
                  >
                    <Bookmark className="w-5 h-5 fill-amber-600 text-amber-700" />
                  </button>
                  <button
                    type="button"
                    onClick={() => speakText(getSummaryPreview(msg), language, speechRate)}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 flex items-center justify-center transition-colors"
                    aria-label={`Hear explanation for ${msg.title}`}
                    title="Hear aloud"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-14">
                <button
                  type="button"
                  onClick={() => onOpenMessage(msg.id)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Read Full Message</span>
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveSaved(msg.id)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-700 hover:text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Remove from Saved</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
