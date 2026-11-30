import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CalendarClock,
  Check,
  Eye,
  EyeOff,
  MessageCircleQuestion,
  Pin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LanguageCode, VaaniMessage } from '../types/vaani';
import { explainSingleMessage } from '../services/assistantClient';
import { speakText, stopSpeaking } from '../services/voiceService';

interface MessageDetailScreenProps {
  message: VaaniMessage;
  language: LanguageCode;
  speechRate: number;
  isShownOnHomepage: boolean;
  isHomeNotification?: boolean;
  homeStatusDescription?: string;
  isSaved?: boolean;
  isSpam?: boolean;
  spamReason?: string;
  onToggleSave?: (messageId: string) => void;
  onToggleSpam?: (messageId: string) => void;
  onToggleShowOnHomepage: (messageId: string) => void;
  onAskFollowUp: (message: VaaniMessage) => void;
  onOpenDeadlines: () => void;
}

function maskSensitiveOtpOrPinText(text: string): string {
  return text.replace(
    /((?:delivery\s+authentication\s+code\s*(?:\(DAC\))?|delivery\s+otp|verification\s+otp|one[\s-]?time[\s-]?password|otp|dac|pin|security\s+code)\s*(?:is|:)?\s*)(\d{4,6})\b/gi,
    (_m, prefix: string, code: string) => `${prefix}${'•'.repeat(code.length)}`
  );
}

export const MessageDetailScreen: React.FC<MessageDetailScreenProps> = ({
  message,
  language,
  speechRate,
  isShownOnHomepage,
  isHomeNotification = false,
  homeStatusDescription,
  isSaved = false,
  isSpam = false,
  spamReason,
  onToggleSave,
  onToggleSpam,
  onToggleShowOnHomepage,
  onAskFollowUp,
  onOpenDeadlines,
}) => {
  const [explanation, setExplanation] = useState<string>(() => {
    if (language === 'hi') return message.simpleExplanation.hi;
    if (language === 'en') return message.simpleExplanation.en;
    return message.simpleExplanation.hinglish;
  });
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [revealSensitive, setRevealSensitive] = useState(false);

  useEffect(() => {
    let active = true;
    const isBuiltInLang =
      message.isDemo && (language === 'hi' || language === 'en' || language === 'hinglish');

    if (isBuiltInLang) {
      setExplanation(
        language === 'hi'
          ? message.simpleExplanation.hi
          : language === 'en'
            ? message.simpleExplanation.en
            : message.simpleExplanation.hinglish
      );
      return;
    }

    setLoadingExplain(true);
    explainSingleMessage(message, language)
      .then((text) => {
        if (active) setExplanation(text);
      })
      .finally(() => {
        if (active) setLoadingExplain(false);
      });

    return () => {
      active = false;
      stopSpeaking();
    };
  }, [message, language]);

  const handleToggleHear = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    } else {
      speakText(
        explanation,
        language,
        speechRate,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }
  };

  const displayOriginal =
    message.hasSensitiveOtpOrPin && !revealSensitive
      ? maskSensitiveOtpOrPinText(message.originalText)
      : message.originalText;

  return (
    <div className="space-y-5">
      {/* Message Header Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
          <span>{message.category}</span>
          <span aria-hidden="true">·</span>
          <span>{message.isDemo ? `${message.channel} (Demo Data)` : 'Gmail (Live)'}</span>
          <span aria-hidden="true">·</span>
          <span
            className={
              message.importance === 'urgent'
                ? 'text-rose-700 font-bold inline-flex items-center gap-1'
                : message.importance === 'important'
                  ? 'text-amber-800 font-bold'
                  : 'text-slate-600'
            }
          >
            {message.importance === 'urgent' && <AlertTriangle className="w-3.5 h-3.5" />}
            {message.importance === 'urgent'
              ? 'Urgent'
              : message.importance === 'important'
                ? 'Important'
                : 'Normal'}
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
          {message.title}
        </h1>

        <div className="text-sm text-slate-600 space-y-0.5">
          <p>
            <span className="font-semibold text-slate-800">From:</span> {message.sender}
          </p>
          {message.sourceAccountEmail && (
            <p>
              <span className="font-semibold text-slate-800">Received in:</span>{' '}
              <span className="font-semibold text-teal-800">{message.sourceAccountEmail}</span>
            </p>
          )}
          <p>
            <span className="font-semibold text-slate-800">Date:</span> {message.dateLabel}
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs space-y-0.5">
            {isSpam && (
              <p className="font-bold text-rose-700 inline-flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                <span>In Spam Messages{spamReason ? ` · ${spamReason}` : ''}</span>
              </p>
            )}
            {(isHomeNotification || isShownOnHomepage) && (
              <p
                className={`font-bold inline-flex items-center gap-1.5 ${
                  isShownOnHomepage ? 'text-teal-800' : 'text-slate-600'
                }`}
                data-testid="message-home-status"
              >
                {isShownOnHomepage ? (
                  <>
                    <Check className="w-4 h-4 text-teal-700" />
                    <span>Status: Visible on Home Screen</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-4 h-4 text-slate-500" />
                    <span>Status: Hidden from Home Screen</span>
                  </>
                )}
              </p>
            )}
            {homeStatusDescription && (
              <p className="text-slate-500 font-medium">{homeStatusDescription}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {onToggleSave && !isSpam && (
              <button
                type="button"
                onClick={() => onToggleSave(message.id)}
                aria-pressed={isSaved}
                data-testid="detail-save-message-btn"
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap border ${
                  isSaved
                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <Bookmark
                  className={`w-4 h-4 ${
                    isSaved ? 'fill-amber-600 text-amber-700' : 'text-slate-600'
                  }`}
                />
                <span>{isSaved ? 'Saved' : 'Save Message'}</span>
              </button>
            )}

            {onToggleSpam && (
              <button
                type="button"
                onClick={() => onToggleSpam(message.id)}
                data-testid="detail-toggle-spam-btn"
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap border ${
                  isSpam
                    ? 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200'
                    : 'bg-slate-50 hover:bg-rose-50 text-slate-800 hover:text-rose-800 border-slate-200 hover:border-rose-200'
                }`}
              >
                {isSpam ? (
                  <>
                    <RotateCcw className="w-4 h-4 text-teal-700" />
                    <span>Restore to Mere Messages</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4" />
                    <span>Mark as Spam</span>
                  </>
                )}
              </button>
            )}

            {!isSpam && (
              <button
                type="button"
                onClick={() => onToggleShowOnHomepage(message.id)}
                aria-pressed={isShownOnHomepage}
                data-testid="toggle-home-visibility-btn"
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                  isShownOnHomepage
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-200'
                    : 'bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200'
                }`}
              >
                {isShownOnHomepage ? (
                  <>
                    <EyeOff className="w-4 h-4 text-slate-700" />
                    <span>Hide from Home Screen</span>
                  </>
                ) : (
                  <>
                    <Pin className="w-4 h-4 text-teal-700" />
                    <span>Show on Home Screen</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Simple Explanation Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-teal-50/80 border border-teal-200 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-teal-950">
            Simple Meaning (Aasaan Bhasha Mein)
          </h2>
          {isSpeaking && (
            <span className="text-xs font-semibold text-teal-800">Reading aloud...</span>
          )}
        </div>

        {loadingExplain ? (
          <p className="text-base text-slate-700">Preparing simple explanation...</p>
        ) : (
          <p className="text-lg font-medium text-slate-900 leading-relaxed">
            {explanation}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={handleToggleHear}
            className="min-h-[50px] px-4 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {isSpeaking ? (
              <>
                <VolumeX className="w-5 h-5" />
                <span>Stop Listening</span>
              </>
            ) : (
              <>
                <Volume2 className="w-5 h-5" />
                <span>Hear Simple Meaning</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onAskFollowUp(message);
            }}
            className="min-h-[50px] px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircleQuestion className="w-5 h-5" />
            <span>Ask Follow-up Question</span>
          </button>
        </div>
      </div>

      {/* Linked Deadline Button if applicable */}
      {message.linkedDeadlineId && (
        <button
          type="button"
          onClick={onOpenDeadlines}
          className="w-full min-h-[52px] p-4 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3">
            <CalendarClock className="w-5 h-5 text-rose-700 shrink-0" />
            <span className="text-sm font-bold text-slate-900">
              This message has a tracked deadline — View in Deadlines
            </span>
          </div>
          <span className="text-xs font-bold text-teal-700 whitespace-nowrap">Open</span>
        </button>
      )}

      {/* Original Message Box */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-700">Original Message</h2>
          {message.hasSensitiveOtpOrPin && (
            <button
              type="button"
              onClick={() => setRevealSensitive((v) => !v)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-900 flex items-center gap-1.5"
            >
              {revealSensitive ? (
                <>
                  <EyeOff className="w-4 h-4" />
                  <span>Hide Code</span>
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  <span>Show Sensitive Code</span>
                </>
              )}
            </button>
          )}
        </div>

        <p className="p-4 rounded-2xl bg-slate-50 border border-slate-200 font-mono-data text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
          {displayOriginal}
        </p>

        {message.hasSensitiveOtpOrPin && (
          <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 p-3 rounded-xl border border-amber-200">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-800" />
            <span>
              Privacy protection: Delivery codes & OTPs stay hidden until you choose to view them. Never share codes over a phone call.
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
