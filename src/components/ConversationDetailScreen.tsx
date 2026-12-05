import React, { useEffect, useState } from 'react';
import { Mic, Send, Volume2 } from 'lucide-react';
import type {
  ActivityRecord,
  ActivityReminderRecord,
  AutoPayMandate,
  ConversationSession,
  DeadlineTask,
  FinanceReminderRecord,
  LanguageCode,
  MessageWatchAlert,
  MessageWatchEvent,
  MobileRechargeRecord,
  PaymentOfferRecord,
  PaymentTransaction,
  VaaniMessage,
} from '../types/vaani';
import { askAssistant, type AssistantResponse } from '../services/assistantClient';
import { speakText, stopSpeaking } from '../services/voiceService';

interface ConversationDetailScreenProps {
  conversation: ConversationSession;
  language: LanguageCode;
  speechRate: number;
  messages: VaaniMessage[];
  deadlines: DeadlineTask[];
  watchAlerts?: MessageWatchAlert[];
  watchEvents?: MessageWatchEvent[];
  transactions?: PaymentTransaction[];
  autoPayMandates?: AutoPayMandate[];
  mobileRecharges?: MobileRechargeRecord[];
  paymentOffers?: PaymentOfferRecord[];
  financeReminders?: FinanceReminderRecord[];
  activities?: ActivityRecord[];
  activityReminders?: ActivityReminderRecord[];
  onContinueByVoice: (conversation: ConversationSession) => void;
  onAppendTurns: (
    conversationId: string,
    userText: string,
    response: AssistantResponse
  ) => void;
  onOpenMessage: (messageId: string) => void;
}

export const ConversationDetailScreen: React.FC<ConversationDetailScreenProps> = ({
  conversation,
  language,
  speechRate,
  messages,
  deadlines,
  watchAlerts,
  watchEvents,
  transactions,
  autoPayMandates,
  mobileRecharges,
  paymentOffers,
  financeReminders,
  activities,
  activityReminders,
  onContinueByVoice,
  onAppendTurns,
  onOpenMessage,
}) => {
  const [followUp, setFollowUp] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const handleSendFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = followUp.trim();
    if (!clean || sending) return;

    setSending(true);
    setFollowUp('');
    const res = await askAssistant({
      question: clean,
      language,
      messages,
      deadlines,
      watchAlerts,
      watchEvents,
      transactions,
      autoPayMandates,
      mobileRecharges,
      paymentOffers,
      financeReminders,
      activities,
      activityReminders,
      history: conversation.turns,
      focusedMessageId: conversation.contextMessageId,
    });
    onAppendTurns(conversation.id, clean, res);
    setSending(false);
  };

  return (
    <div className="space-y-4">
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold text-slate-900 truncate">
            {conversation.title}
          </h2>
          <p className="text-xs text-slate-600">{conversation.updatedAtLabel}</p>
        </div>

        <button
          type="button"
          onClick={() => onContinueByVoice(conversation)}
          className="min-h-[46px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap transition-colors"
        >
          <Mic className="w-4 h-4" />
          <span>Speak Follow-up</span>
        </button>
      </div>

      {/* Turns */}
      <div className="space-y-3">
        {conversation.turns.map((turn) => (
          <div
            key={turn.id}
            className={`p-4 sm:p-5 rounded-3xl border ${
              turn.role === 'user'
                ? 'bg-slate-900 text-white border-slate-900 ml-6 sm:ml-12'
                : 'bg-white text-slate-900 border-slate-200 mr-4 sm:mr-10'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span
                className={`text-xs font-bold ${
                  turn.role === 'user' ? 'text-slate-300' : 'text-teal-800'
                }`}
              >
                {turn.role === 'user' ? 'You' : 'VaaniSetu'} · {turn.timestampLabel}
              </span>
              {turn.role === 'assistant' && (
                <button
                  type="button"
                  onClick={() => speakText(turn.text, language, speechRate)}
                  className="min-h-[36px] px-3 py-1 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 text-xs font-bold flex items-center gap-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Hear</span>
                </button>
              )}
            </div>
            <p className="text-base leading-relaxed">{turn.text}</p>

            {turn.referencedMessageIds && turn.referencedMessageIds.length > 0 && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-2">
                {turn.referencedMessageIds.map((id) => {
                  const m = messages.find((msg) => msg.id === id);
                  if (!m) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onOpenMessage(id)}
                      className="text-xs font-semibold text-teal-800 hover:underline bg-teal-50 px-3 py-1.5 rounded-xl"
                    >
                      Source: {m.title}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Continue conversation input */}
      <form
        onSubmit={handleSendFollowUp}
        className="p-3 rounded-3xl bg-white border border-slate-200 flex items-center gap-2"
      >
        <input
          type="text"
          value={followUp}
          onChange={(e) => setFollowUp(e.target.value)}
          placeholder="Ask a follow-up in this conversation..."
          aria-label="Follow-up question"
          className="flex-1 min-h-[46px] px-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-base text-slate-900"
        />
        <button
          type="submit"
          disabled={!followUp.trim() || sending}
          className="min-h-[46px] px-4 rounded-2xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white font-bold text-sm flex items-center gap-2 shrink-0 transition-colors"
        >
          <Send className="w-4 h-4" />
          <span>{sending ? 'Sending...' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
};
