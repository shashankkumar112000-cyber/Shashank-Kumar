import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { VaaniMessage } from '../types/vaani';
import type { SpamClassificationResult } from '../services/spamClassifier';

export interface SpamMessageEntry {
  message: VaaniMessage;
  classification: SpamClassificationResult;
}

interface SpamMessagesScreenProps {
  spamEntries: SpamMessageEntry[];
  onOpenMessage: (messageId: string) => void;
  onRestoreToMereMessages: (messageId: string) => void;
  onDeletePermanently: (messageId: string) => void;
  onOpenMereMessages: () => void;
}

export const SpamMessagesScreen: React.FC<SpamMessagesScreenProps> = React.memo(({
  spamEntries,
  onOpenMessage,
  onRestoreToMereMessages,
  onDeletePermanently,
  onOpenMereMessages,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteMsg, setPendingDeleteMsg] = useState<VaaniMessage | null>(null);

  useEffect(() => {
    if (!pendingDeleteMsg) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPendingDeleteMsg(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingDeleteMsg]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return spamEntries;
    return spamEntries.filter(({ message, classification }) =>
      message.title.toLowerCase().includes(q) ||
      message.sender.toLowerCase().includes(q) ||
      message.originalText.toLowerCase().includes(q) ||
      (classification.categoryLabel ?? '').toLowerCase().includes(q)
    );
  }, [spamEntries, searchQuery]);

  return (
    <div className="space-y-4">
      <section className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-rose-700" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Spam Messages
            </h2>
            <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
              {spamEntries.length}{' '}
              {spamEntries.length === 1 ? 'suspicious message' : 'suspicious messages'} isolated safely away from Mere Messages and Important Updates.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenMereMessages}
          className="min-h-[42px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
        >
          View Mere Messages
        </button>
      </section>

      {spamEntries.length > 0 && (
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search spam sender or scam type..."
            aria-label="Search spam messages"
            className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl bg-white border border-slate-200 text-base text-slate-900 placeholder:text-slate-400"
          />
        </div>
      )}

      {spamEntries.length === 0 ? (
        <section
          className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3"
          data-testid="spam-messages-empty"
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6 text-emerald-700" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            No spam messages right now
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Suspicious lottery claims, fake KYC phishing links, and unwanted messages appear here automatically or when you mark any message as spam.
          </p>
        </section>
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center">
          <p className="text-base font-semibold text-slate-800">
            No spam messages match “{searchQuery}”.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(({ message, classification }) => (
            <div
              key={message.id}
              data-testid={`spam-message-card-${message.id}`}
              className="p-4 sm:p-5 rounded-3xl bg-white border border-rose-200/80 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenMessage(message.id)}
                  className="flex-1 text-left flex items-start gap-3.5 min-w-0"
                >
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldAlert className="w-5 h-5 text-rose-700" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                      <span className="text-rose-700">
                        {classification.categoryLabel ?? 'Spam Alert'}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600">
                        {message.isDemo ? `${message.channel} (Demo)` : 'Gmail (Live)'}
                      </span>
                    </div>

                    <h3 className="mt-1 text-base sm:text-lg font-bold text-slate-900">
                      {message.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {message.sender} · {message.dateLabel}
                    </p>
                    <p className="mt-2 text-sm text-slate-700 line-clamp-2">
                      {message.originalText}
                    </p>
                    {classification.reason && (
                      <p className="mt-1.5 text-xs font-medium text-rose-800">
                        Why flagged: {classification.reason}
                      </p>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenMessage(message.id)}
                  className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"
                  aria-label={`Open details for ${message.title}`}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-14">
                <button
                  type="button"
                  onClick={() => onRestoreToMereMessages(message.id)}
                  data-testid={`restore-spam-btn-${message.id}`}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restore to Mere Messages</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPendingDeleteMsg(message)}
                  data-testid={`delete-spam-btn-${message.id}`}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Permanently</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* In-App Accessible Confirmation Modal for Permanent Deletion */}
      {pendingDeleteMsg && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-spam-delete-title"
          data-testid="confirm-permanent-delete-modal"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-700" />
              </div>
              <div>
                <h3
                  id="confirm-spam-delete-title"
                  className="text-lg font-extrabold text-slate-900"
                >
                  Delete Message Permanently?
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  “{pendingDeleteMsg.title}” from {pendingDeleteMsg.sender} will be permanently removed from VaaniSetu.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteMsg(null)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = pendingDeleteMsg.id;
                  setPendingDeleteMsg(null);
                  onDeletePermanently(id);
                }}
                data-testid="confirm-permanent-delete-btn"
                className="min-h-[44px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-sm font-bold transition-colors"
              >
                Yes, Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
