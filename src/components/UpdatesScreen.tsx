import React, { useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  MessageCircleQuestion,
  Volume2,
} from 'lucide-react';
import type { LanguageCode, VaaniMessage } from '../types/vaani';
import { speakText, stopSpeaking } from '../services/voiceService';

interface UpdatesScreenProps {
  messages: VaaniMessage[];
  language: LanguageCode;
  speechRate: number;
  onOpenMessage: (messageId: string) => void;
  onAskFollowUp: (message: VaaniMessage) => void;
}

export const UpdatesScreen: React.FC<UpdatesScreenProps> = React.memo(({
  messages,
  language,
  speechRate,
  onOpenMessage,
  onAskFollowUp,
}) => {
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const importantItems = useMemo(
    () =>
      messages.filter(
        (m) => m.importance === 'urgent' || m.importance === 'important'
      ),
    [messages]
  );

  const getSimpleText = (msg: VaaniMessage) => {
    if (language === 'hi') return msg.simpleExplanation.hi;
    if (language === 'en') return msg.simpleExplanation.en;
    return msg.simpleExplanation.hinglish;
  };

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-3xl bg-white border border-slate-200">
        <h2 className="text-lg font-extrabold text-slate-900">
          Urgent Bills, Appointments & Alerts
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Showing {importantItems.length} priority messages that need your attention. Tap any card for full details or ask a follow-up question.
        </p>
      </div>

      <div className="space-y-3">
        {importantItems.map((msg) => {
          const summary = getSimpleText(msg);
          return (
            <div
              key={msg.id}
              className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3"
            >
              <button
                type="button"
                onClick={() => onOpenMessage(msg.id)}
                className="w-full text-left flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span
                      className={
                        msg.importance === 'urgent'
                          ? 'text-rose-700 inline-flex items-center gap-1'
                          : 'text-amber-800'
                      }
                    >
                      {msg.importance === 'urgent' && (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {msg.importance === 'urgent' ? 'Urgent' : 'Important'}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600">{msg.category}</span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600 font-medium">{msg.dateLabel}</span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{msg.title}</h3>
                  {msg.sourceAccountEmail && (
                    <p className="text-xs font-semibold text-teal-800">
                      Received in: {msg.sourceAccountEmail}
                    </p>
                  )}
                  <p className="text-sm text-slate-700 leading-relaxed">{summary}</p>
                </div>

                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 mt-2" />
              </button>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => speakText(summary, language, speechRate)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 font-semibold text-sm flex items-center gap-2 transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Hear</span>
                </button>

                <button
                  type="button"
                  onClick={() => onAskFollowUp(msg)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm flex items-center gap-2 transition-colors"
                >
                  <MessageCircleQuestion className="w-4 h-4" />
                  <span>Ask Follow-up</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
