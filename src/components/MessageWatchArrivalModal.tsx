import React from 'react';
import { BellRing, BookOpen, Volume2, X } from 'lucide-react';
import type {
  LanguageCode,
  MessageWatchAlert,
  MessageWatchPreferences,
  VaaniMessage,
} from '../types/vaani';
import { buildArrivalAnnouncement } from '../services/messageWatchEngine';
import { speakText, stopSpeaking } from '../services/voiceService';

interface MessageWatchArrivalModalProps {
  arrival: {
    alert: MessageWatchAlert;
    message: VaaniMessage;
    channelsUsed: string;
  } | null;
  language: LanguageCode;
  prefs: MessageWatchPreferences;
  onReadMessage: (messageId: string) => void;
  onDismiss: () => void;
}

export const MessageWatchArrivalModal: React.FC<MessageWatchArrivalModalProps> = ({
  arrival,
  language,
  prefs,
  onReadMessage,
  onDismiss,
}) => {
  if (!arrival) return null;

  const { alert, message, channelsUsed } = arrival;
  const announcement = buildArrivalAnnouncement(alert.alertName, language);
  const simpleMeaning =
    language === 'hi'
      ? message.simpleExplanation.hi
      : language === 'en'
        ? message.simpleExplanation.en
        : message.simpleExplanation.hinglish;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 md:p-4"
      role="alertdialog"
      aria-modal="true"
      aria-label={`Message Watch Alert: ${alert.alertName}`}
    >
      <div className="w-full max-w-lg bg-white rounded-t-3xl md:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-teal-50/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <BellRing className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-teal-900">
                Intezaar Wale Messages · Match Arrived
              </p>
              <h2 className="text-lg font-extrabold text-slate-900 truncate">
                {alert.alertName}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onDismiss();
            }}
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-600 hover:bg-white/80 flex items-center justify-center shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-2">
            <p className="text-base font-bold text-slate-900 leading-relaxed">
              “{announcement}”
            </p>
            <p className="text-xs font-semibold text-teal-900">
              Triggered: {channelsUsed}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <p className="text-xs font-semibold text-slate-600">
              From: {message.sender} · {message.dateLabel}
            </p>
            <h3 className="text-base font-bold text-slate-900">{message.title}</h3>
            <p className="text-sm text-slate-700 leading-relaxed">{simpleMeaning}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onReadMessage(message.id);
              }}
              className="min-h-[50px] px-4 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <BookOpen className="w-5 h-5" />
              <span>Read Message</span>
            </button>

            <button
              type="button"
              onClick={() =>
                speakText(
                  `${message.title}. ${simpleMeaning}`,
                  prefs.voiceLanguage || language,
                  prefs.voiceSpeed,
                  undefined,
                  undefined,
                  prefs.voiceVolume
                )
              }
              className="min-h-[50px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Volume2 className="w-5 h-5" />
              <span>Hear Message</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onDismiss();
              }}
              className="sm:col-span-2 min-h-[46px] px-4 rounded-2xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
