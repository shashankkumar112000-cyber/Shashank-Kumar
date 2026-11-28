import React from 'react';
import { ChevronRight, MessageSquare, Mic } from 'lucide-react';
import type { ConversationSession } from '../types/vaani';

interface HistoryScreenProps {
  conversations: ConversationSession[];
  onOpenConversation: (conversationId: string) => void;
  onStartNewQuestion: () => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  conversations,
  onOpenConversation,
  onStartNewQuestion,
}) => {
  return (
    <div className="space-y-4">
      <div className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Conversation History
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Tap any conversation to read or continue asking questions.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNewQuestion}
          className="min-h-[46px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap transition-colors"
        >
          <Mic className="w-4 h-4" />
          <span>New Question</span>
        </button>
      </div>

      {conversations.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center">
          <p className="text-base font-bold text-slate-800">
            No conversations yet in this session.
          </p>
          <p className="text-sm text-slate-600 mt-1">
            Tap New Question to speak with VaaniSetu.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {conversations.map((conv) => {
            const lastTurn = conv.turns[conv.turns.length - 1];
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onOpenConversation(conv.id)}
                className="w-full p-5 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-3 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                    <MessageSquare className="w-5 h-5 text-teal-700" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-500">
                      {conv.updatedAtLabel} · {conv.turns.length} messages
                    </p>
                    <h3 className="mt-1 text-base sm:text-lg font-bold text-slate-900 truncate">
                      {conv.title}
                    </h3>
                    {lastTurn && (
                      <p className="mt-1 text-sm text-slate-600 line-clamp-2">
                        {lastTurn.text}
                      </p>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 mt-2" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
