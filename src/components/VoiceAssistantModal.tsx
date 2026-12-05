import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Home,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
  Square,
  Volume2,
  VolumeX,
  X,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';
import type {
  ActivityRecord,
  ActivityReminderRecord,
  AutoPayMandate,
  ConversationTurn,
  DeadlineTask,
  FinanceReminderRecord,
  LanguageCode,
  MessageWatchAlert,
  MessageWatchEvent,
  MobileRechargeRecord,
  PaymentOfferRecord,
  PaymentTransaction,
  VaaniMessage,
  VoiceModalPhase,
} from '../types/vaani';
import { EXAMPLE_PROMPTS, SUPPORTED_LANGUAGES, getUiCopy } from '../data/demoData';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../services/voiceService';
import { askAssistant, type AssistantResponse } from '../services/assistantClient';

interface VoiceAssistantModalProps {
  isOpen: boolean;
  initialMode: 'voice' | 'type';
  initialQuestion?: string;
  focusedMessage?: VaaniMessage;
  existingHistory?: ConversationTurn[];
  language: LanguageCode;
  speechRate: number;
  autoSpeak: boolean;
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
  onClose: () => void;
  onReturnHome: () => void;
  onOpenMessage: (messageId: string) => void;
  onSaveTurn: (
    userText: string,
    assistantResponse: AssistantResponse,
    focusedMessageId?: string
  ) => void;
}

export const VoiceAssistantModal: React.FC<VoiceAssistantModalProps> = ({
  isOpen,
  initialMode,
  initialQuestion,
  focusedMessage,
  existingHistory,
  language,
  speechRate,
  autoSpeak,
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
  onClose,
  onReturnHome,
  onOpenMessage,
  onSaveTurn,
}) => {
  const [phase, setPhase] = useState<VoiceModalPhase>('listening');
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [response, setResponse] = useState<AssistantResponse | null>(null);
  const [lastAskedText, setLastAskedText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const focusTimerRef = useRef<number | null>(null);
  const transcriptRef = useRef('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  const copy = getUiCopy(language);
  const examples = EXAMPLE_PROMPTS[language] ?? EXAMPLE_PROMPTS.hinglish;

  const scheduleTextareaFocus = (delayMs: number) => {
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
    }
    focusTimerRef.current = window.setTimeout(() => {
      focusTimerRef.current = null;
      textareaRef.current?.focus();
    }, delayMs);
  };

  const stopTimerAndMic = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
    if (recognizerRef.current) {
      try {
        recognizerRef.current.onend = null;
        recognizerRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognizerRef.current = null;
    }
  };

  const startListeningSession = () => {
    stopSpeaking();
    setIsSpeaking(false);
    stopTimerAndMic();
    setMicError(null);
    setResponse(null);
    setIsEditing(false);
    setTranscript('');
    transcriptRef.current = '';
    setInterimText('');
    setSeconds(0);
    setPhase('listening');

    timerRef.current = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);

    if (!isSpeechRecognitionSupported()) {
      setMicError(
        language === 'en'
          ? 'Live browser microphone speech recognition is not supported on this browser. You can tap a sample voice question below or type your question.'
          : 'Is browser mein live microphone speech available nahi hai. Aap neeche diye sawaal tap karein ya likhkar poochein.'
      );
      return;
    }

    const recognizer = createSpeechRecognizer(language);
    if (!recognizer) {
      setMicError('Microphone unavailable. Please type your question or choose an example.');
      return;
    }

    recognizer.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const piece = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += piece + ' ';
        } else {
          interimChunk += piece + ' ';
        }
      }
      const combined = finalChunk.trim();
      if (combined) {
        transcriptRef.current = combined;
        setTranscript(combined);
      }
      setInterimText(interimChunk.trim());
    };

    recognizer.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMicError(
          language === 'en'
            ? 'Microphone permission was denied. Please allow microphone access in your browser settings, or type your question below.'
            : 'Microphone ki anumati nahi mili. Aap browser settings se mic allow karein, ya neeche likhkar / example tap karke poochein.'
        );
        stopTimerAndMic();
      } else if (event.error === 'no-speech') {
        setMicError(
          language === 'en'
            ? 'No speech heard yet. Speak clearly near the phone or tap Stop to type.'
            : 'Abhi awaaz sunayi nahi di. Phone ke paas saaf bolein ya Stop dabakar likhein.'
        );
      } else {
        setMicError(
          language === 'en'
            ? 'Could not hear clearly. Try speaking again or edit text manually.'
            : 'Awaaz saaf nahi aayi. Dobara bolein ya likhkar poochein.'
        );
      }
    };

    recognizer.onend = () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };

    try {
      recognizer.start();
      recognizerRef.current = recognizer;
    } catch {
      setMicError('Could not start microphone. You can type or tap an example below.');
    }
  };

  const handleStopListening = () => {
    const merged = (transcriptRef.current || interimText).trim();
    stopTimerAndMic();
    setTranscript(merged);
    setInterimText('');
    setPhase('review');
    if (!merged) {
      setIsEditing(true);
    }
  };

  const submitQuestion = async (textToSubmit: string) => {
    const clean = textToSubmit.trim();
    if (!clean) {
      setIsEditing(true);
      textareaRef.current?.focus();
      return;
    }

    stopTimerAndMic();
    stopSpeaking();
    setLastAskedText(clean);
    setPhase('processing');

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
      history: existingHistory,
      focusedMessageId: focusedMessage?.id,
    });

    setResponse(res);
    setPhase('answer');
    onSaveTurn(clean, res, focusedMessage?.id);

    if (autoSpeak) {
      speakText(
        res.answer,
        language,
        speechRate,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopTimerAndMic();
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    if (initialQuestion && initialQuestion.trim()) {
      setTranscript(initialQuestion);
      submitQuestion(initialQuestion);
      return;
    }

    if (initialMode === 'type') {
      stopTimerAndMic();
      setTranscript('');
      setInterimText('');
      setResponse(null);
      setMicError(null);
      setIsEditing(true);
      setPhase('review');
      scheduleTextareaFocus(60);
    } else {
      startListeningSession();
    }

    return () => {
      stopTimerAndMic();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialMode, initialQuestion]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopTimerAndMic();
        stopSpeaking();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const referencedMsgs = (response?.referencedMessageIds ?? [])
    .map((id) => messages.find((m) => m.id === id))
    .filter((m): m is VaaniMessage => Boolean(m));

  const handleToggleSpeakAnswer = () => {
    if (!response) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    } else {
      speakText(
        response.answer,
        language,
        speechRate,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="VaaniSetu Voice Assistant"
    >
      <div className="w-full max-w-xl bg-white rounded-t-3xl md:rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-100">
          <button
            type="button"
            onClick={() => {
              stopTimerAndMic();
              stopSpeaking();
              onClose();
            }}
            className="min-h-[44px] min-w-[44px] px-2 -ml-1 rounded-xl hover:bg-slate-100 text-slate-800 flex items-center gap-1.5 text-sm font-semibold shrink-0"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">{copy.back}</span>
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h2 className="text-lg font-bold text-slate-900 truncate">
              {phase === 'listening'
                ? 'Listening · Sun rahe hain...'
                : phase === 'review'
                  ? 'Check Your Question'
                  : phase === 'processing'
                    ? 'Understanding...'
                    : 'VaaniSetu Answer'}
            </h2>
            <p className="text-xs text-slate-600 truncate">
              {langMeta?.nativeName}
              {focusedMessage ? ` · About: ${focusedMessage.title}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              stopTimerAndMic();
              stopSpeaking();
              onClose();
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
            aria-label="Close assistant"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* LISTENING STATE */}
          {phase === 'listening' && (
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center py-4">
                <div className="relative flex items-center justify-center">
                  <div className="w-28 h-28 rounded-full bg-teal-50 border-4 border-teal-600 flex items-center justify-center shadow-inner">
                    <Mic className="w-12 h-12 text-teal-700" />
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2 text-2xl font-bold text-slate-900 font-mono-data tabular-nums">
                  <span>{formatTimer(seconds)}</span>
                </div>
                <p className="mt-1 text-base font-medium text-slate-700">
                  {language === 'en'
                    ? 'Speak clearly now...'
                    : language === 'hi'
                      ? 'अब आराम से बोलिए...'
                      : 'Ab aaram se boliye...'}
                </p>

                {/* Live transcript preview */}
                <div className="mt-4 w-full min-h-[72px] p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left">
                  <p className="text-xs font-semibold text-slate-500 mb-1">
                    Recognized Speech
                  </p>
                  <p className="text-base text-slate-900">
                    {transcript || interimText ? (
                      <>
                        <span>{transcript} </span>
                        <span className="text-slate-500">{interimText}</span>
                      </>
                    ) : (
                      <span className="text-slate-400">
                        “Aaj kya important message aaya?”
                      </span>
                    )}
                  </p>
                </div>

                {micError && (
                  <div className="mt-3 w-full p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-left flex items-start gap-3">
                    <MicOff className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-950">{micError}</p>
                  </div>
                )}
              </div>

              {/* Primary Stop Listening button */}
              <button
                type="button"
                onClick={handleStopListening}
                className="w-full min-h-[54px] rounded-2xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-sm transition-colors"
              >
                <Square className="w-5 h-5 fill-current" />
                <span>Stop Listening</span>
              </button>

              {/* Quick sample speech fallback for mic-less or denied testing */}
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-600 mb-2.5">
                  Or tap a sample question to test immediately:
                </p>
                <div className="flex flex-col gap-2">
                  {examples.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => {
                        stopTimerAndMic();
                        setTranscript(ex);
                        setInterimText('');
                        setPhase('review');
                      }}
                      className="w-full min-h-[44px] px-4 py-2.5 text-left rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-sm font-medium text-slate-800 transition-colors"
                    >
                      “{ex}”
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* REVIEW RECOGNIZED SPEECH STATE */}
          {phase === 'review' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-600">
                    Your Question ({formatTimer(seconds)})
                  </span>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(true);
                        scheduleTextareaFocus(40);
                      }}
                      className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <textarea
                    ref={textareaRef}
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    rows={3}
                    placeholder={
                      language === 'en'
                        ? 'Type your question here...'
                        : 'Yahan apna sawaal likhein...'
                    }
                    className="w-full p-3 rounded-xl bg-white border border-slate-300 text-base text-slate-900 focus:border-teal-600"
                  />
                ) : (
                  <p className="text-lg font-medium text-slate-900 leading-relaxed">
                    {transcript || (
                      <span className="text-slate-400">
                        No speech captured. Tap Edit Text or Speak Again.
                      </span>
                    )}
                  </p>
                )}
              </div>

              {/* Quick suggestions when typing/editing */}
              <div>
                <p className="text-xs font-semibold text-slate-600 mb-2">
                  Quick questions:
                </p>
                <div className="flex flex-col gap-2">
                  {examples.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => {
                        setTranscript(ex);
                        setIsEditing(false);
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2 text-left rounded-xl bg-white hover:bg-teal-50 border border-slate-200 text-sm font-medium text-slate-800 transition-colors"
                    >
                      “{ex}”
                    </button>
                  ))}
                </div>
              </div>

              {/* FOUR MANDATORY CONTROLS: Send, Speak Again, Cancel, Edit Text */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => submitQuestion(transcript)}
                  disabled={!transcript.trim()}
                  className="col-span-2 min-h-[52px] rounded-2xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <Send className="w-5 h-5" />
                  <span>Send Question</span>
                </button>

                <button
                  type="button"
                  onClick={startListeningSession}
                  className="min-h-[48px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Speak Again</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(true);
                    scheduleTextareaFocus(40);
                  }}
                  className="min-h-[48px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Edit Text</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopTimerAndMic();
                    onClose();
                  }}
                  className="col-span-2 min-h-[46px] rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </button>
              </div>
            </div>
          )}

          {/* PROCESSING STATE */}
          {phase === 'processing' && (
            <div className="py-10 flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 rounded-full border-4 border-teal-200 border-t-teal-700 animate-spin" />
              <div>
                <p className="text-lg font-bold text-slate-900">
                  {language === 'en'
                    ? 'Checking your messages...'
                    : language === 'hi'
                      ? 'आपके संदेश देख रहे हैं...'
                      : 'Aapke messages check kar rahe hain...'}
                </p>
                <p className="text-sm text-slate-600 mt-1">“{lastAskedText}”</p>
              </div>
            </div>
          )}

          {/* ANSWER STATE */}
          {phase === 'answer' && response && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500 mb-1">You asked</p>
                <p className="text-sm font-medium text-slate-800">“{lastAskedText}”</p>
              </div>

              <div
                className={`p-5 rounded-2xl border ${
                  response.needsClarification
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-teal-50/70 border-teal-200'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                    {response.needsClarification ? (
                      <>
                        <HelpCircle className="w-4 h-4 text-amber-800" />
                        <span className="text-amber-900">Clarification Needed</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 text-teal-700" />
                        <span>VaaniSetu Answer</span>
                      </>
                    )}
                  </span>
                  {isSpeaking && (
                    <span className="text-xs font-semibold text-teal-800">Speaking aloud...</span>
                  )}
                </div>
                <p className="text-lg font-medium text-slate-900 leading-relaxed">
                  {response.answer}
                </p>
              </div>

              {response.safetyNote && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
                  <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                  <p className="text-xs font-medium text-amber-950">{response.safetyNote}</p>
                </div>
              )}

              {referencedMsgs.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600">
                    Source Messages Used ({referencedMsgs.length})
                  </p>
                  {referencedMsgs.map((msg) => (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => {
                        stopSpeaking();
                        onOpenMessage(msg.id);
                      }}
                      className="w-full p-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {msg.title}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {msg.sender} · {msg.dateLabel}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {/* THREE MANDATORY CONTROLS: Replay Answer, Ask Again, Return Home */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleToggleSpeakAnswer}
                  className="min-h-[50px] px-4 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  {isSpeaking ? (
                    <>
                      <VolumeX className="w-5 h-5" />
                      <span>Stop Voice</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-5 h-5" />
                      <span>Replay Answer</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={startListeningSession}
                  className="min-h-[50px] px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Mic className="w-5 h-5" />
                  <span>Ask Again</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    onReturnHome();
                  }}
                  className="sm:col-span-2 min-h-[48px] px-4 rounded-2xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Home className="w-4 h-4" />
                  <span>Return Home</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
