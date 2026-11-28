import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  Edit3,
  History,
  Info,
  Mic,
  Pause,
  Play,
  Plus,
  Save,
  Send,
  Settings2,
  Smartphone,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  LanguageCode,
  MessageCategory,
  MessageWatchAlert,
  MessageWatchEvent,
  MessageWatchPreferences,
  NotificationCombo,
  SoundPreset,
  VaaniMessage,
  VibrationPatternType,
} from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';
import {
  COMBO_OPTIONS,
  SIMULATED_SMS_PRESETS,
  SOUND_PRESETS,
  VIBRATION_PATTERNS,
  VOICE_COMMAND_EXAMPLES,
  buildArrivalAnnouncement,
  extractWatchAlertFromSpeech,
  formatComboLabel,
  playNotificationSound,
  triggerVibration,
  type ExtractedWatchDraft,
  type SimulatedSmsPreset,
} from '../services/messageWatchEngine';
import { getAndroidSmsCapabilities } from '../services/androidSmsBridge';
import {
  MAX_SPEECH_RATE,
  MIN_SPEECH_RATE,
  SPEECH_RATE_STEP,
  createSpeechRecognizer,
  formatSpeechRate,
  isSpeechRecognitionSupported,
  normalizeSpeechRate,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../services/voiceService';

interface MessageWatchScreenProps {
  alerts: MessageWatchAlert[];
  events: MessageWatchEvent[];
  prefs: MessageWatchPreferences;
  messages: VaaniMessage[];
  language: LanguageCode;
  onSaveAlert: (alert: MessageWatchAlert) => void;
  onDeleteAlert: (alertId: string) => void;
  onTogglePauseAlert: (alertId: string) => void;
  onToggleKeepMonitoring: (alertId: string) => void;
  onSavePreferences: (prefs: MessageWatchPreferences) => void;
  onSimulateIncomingMessage: (payload: {
    sender: string;
    title: string;
    body: string;
    category: MessageCategory;
    importance: 'urgent' | 'important' | 'normal';
    simpleHinglish?: string;
    simpleHi?: string;
    simpleEn?: string;
  }) => void;
  onOpenMessage: (messageId: string) => void;
}

type WatchTab = 'alerts' | 'history' | 'preferences';
type CreatorMode = 'closed' | 'voice' | 'voice_confirm' | 'text';

const CATEGORIES: MessageCategory[] = [
  'Government',
  'Banking',
  'Bills',
  'Healthcare',
  'Other',
];

export const MessageWatchScreen: React.FC<MessageWatchScreenProps> = ({
  alerts,
  events,
  prefs,
  messages,
  language,
  onSaveAlert,
  onDeleteAlert,
  onTogglePauseAlert,
  onToggleKeepMonitoring,
  onSavePreferences,
  onSimulateIncomingMessage,
  onOpenMessage,
}) => {
  const [activeTab, setActiveTab] = useState<WatchTab>('alerts');
  const [creatorMode, setCreatorMode] = useState<CreatorMode>('closed');
  const [editingAlertId, setEditingAlertId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Voice creation state
  const [isListening, setIsListening] = useState(false);
  const [voiceCommandText, setVoiceCommandText] = useState('');
  const [voiceInterim, setVoiceInterim] = useState('');
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractedDraft, setExtractedDraft] = useState<ExtractedWatchDraft | null>(null);

  // Text form state
  const [alertName, setAlertName] = useState('');
  const [senderInput, setSenderInput] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<MessageCategory>('Government');
  const [comboInput, setComboInput] = useState<NotificationCombo>(prefs.combination);
  const [keepMonitoringInput, setKeepMonitoringInput] = useState(false);

  // Local Preferences Editor State
  const [prefDraft, setPrefDraft] = useState<MessageWatchPreferences>(prefs);
  const [vibrationTestNote, setVibrationTestNote] = useState<string | null>(null);

  // Custom Incoming SMS simulator state
  const [showCustomSmsForm, setShowCustomSmsForm] = useState(false);
  const [customSmsSender, setCustomSmsSender] = useState('DICC Bihar (JD-DICCBH)');
  const [customSmsBody, setCustomSmsBody] = useState(
    'Dear Student, your scholarship application has been approved.'
  );

  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const voiceTextRef = useRef('');

  const androidCaps = getAndroidSmsCapabilities();
  const voiceExamples =
    VOICE_COMMAND_EXAMPLES[language] ?? VOICE_COMMAND_EXAMPLES.hinglish;

  useEffect(() => {
    setPrefDraft(prefs);
  }, [prefs]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
      if (recognizerRef.current) {
        try {
          recognizerRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const stopVoiceCapture = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognizerRef.current) {
      try {
        recognizerRef.current.onend = null;
        recognizerRef.current.stop();
      } catch {
        // ignore
      }
      recognizerRef.current = null;
    }
    setIsListening(false);
  };

  const openNewAlertVoice = () => {
    stopVoiceCapture();
    setEditingAlertId(null);
    setVoiceCommandText('');
    voiceTextRef.current = '';
    setVoiceInterim('');
    setVoiceSeconds(0);
    setVoiceError(null);
    setExtractedDraft(null);
    setActiveTab('alerts');
    setCreatorMode('voice');
  };

  const openEditAlertText = (alert: MessageWatchAlert) => {
    stopVoiceCapture();
    setEditingAlertId(alert.id);
    setAlertName(alert.alertName);
    setSenderInput(alert.sender);
    setKeywordsInput(alert.keywords.join(', '));
    setDescriptionInput(alert.description);
    setCategoryInput(alert.category);
    setComboInput(alert.notificationCombo);
    setKeepMonitoringInput(alert.keepMonitoring);
    setActiveTab('alerts');
    setCreatorMode('text');
  };

  const openNewAlertText = () => {
    stopVoiceCapture();
    setEditingAlertId(null);
    setAlertName('');
    setSenderInput('');
    setKeywordsInput('');
    setDescriptionInput('');
    setCategoryInput('Government');
    setComboInput(prefs.combination);
    setKeepMonitoringInput(false);
    setActiveTab('alerts');
    setCreatorMode('text');
  };

  const startVoiceRecording = () => {
    stopSpeaking();
    stopVoiceCapture();
    setVoiceError(null);
    setVoiceCommandText('');
    voiceTextRef.current = '';
    setVoiceInterim('');
    setVoiceSeconds(0);

    if (!isSpeechRecognitionSupported()) {
      setVoiceError(
        language === 'en'
          ? 'Live microphone recognition is unavailable in this browser. Tap a sample voice command below or type what you are waiting for.'
          : 'Is browser mein live microphone uplabdh nahi hai. Neeche diya example tap karein ya likhkar batayein.'
      );
      return;
    }

    const recognizer = createSpeechRecognizer(language);
    if (!recognizer) {
      setVoiceError('Microphone unavailable. Please type or choose a sample command.');
      return;
    }

    setIsListening(true);
    timerRef.current = window.setInterval(() => {
      setVoiceSeconds((s) => s + 1);
    }, 1000);

    recognizer.onresult = (ev) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = 0; i < ev.results.length; i += 1) {
        const res = ev.results[i];
        const piece = res[0]?.transcript ?? '';
        if (res.isFinal) finalChunk += piece + ' ';
        else interimChunk += piece + ' ';
      }
      const clean = finalChunk.trim();
      if (clean) {
        voiceTextRef.current = clean;
        setVoiceCommandText(clean);
      }
      setVoiceInterim(interimChunk.trim());
    };

    recognizer.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setVoiceError(
          language === 'en'
            ? 'Microphone permission was denied. You can type your request below or tap a sample command.'
            : 'Microphone ki anumati nahi mili. Neeche likhein ya sample command tap karein.'
        );
      } else {
        setVoiceError(
          language === 'en'
            ? 'Could not hear clearly. Try again or type your request below.'
            : 'Awaaz saaf nahi aayi. Dobara bolein ya neeche likhkar banayein.'
        );
      }
      stopVoiceCapture();
    };

    recognizer.onend = () => {
      stopVoiceCapture();
    };

    try {
      recognizer.start();
      recognizerRef.current = recognizer;
    } catch {
      stopVoiceCapture();
      setVoiceError('Could not start microphone. Please type or tap an example below.');
    }
  };

  const handleExtractFromCommand = async (rawCommand?: string) => {
    const command = (rawCommand ?? (voiceTextRef.current || voiceInterim || voiceCommandText)).trim();
    stopVoiceCapture();
    if (!command) {
      setVoiceError('Please speak or type what message you are waiting for.');
      return;
    }
    setVoiceCommandText(command);
    setExtracting(true);
    setVoiceError(null);
    const draft = await extractWatchAlertFromSpeech(command, language, prefs.combination);
    setExtracting(false);
    setExtractedDraft(draft);
    setCreatorMode('voice_confirm');
  };

  const handleConfirmVoiceDraft = () => {
    if (!extractedDraft) return;
    const todayLabel = new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const newAlert: MessageWatchAlert = {
      id: `watch-${Date.now()}`,
      alertName: extractedDraft.alertName,
      sender: extractedDraft.sender,
      keywords: extractedDraft.keywords,
      description: extractedDraft.description,
      category: extractedDraft.category,
      status: 'active',
      keepMonitoring: false,
      createdAtLabel: todayLabel,
      notificationCombo: extractedDraft.notificationCombo,
      matchedMessageIds: [],
    };
    onSaveAlert(newAlert);
    setCreatorMode('closed');
    setExtractedDraft(null);
  };

  const handleEditVoiceDraft = () => {
    if (!extractedDraft) return;
    setEditingAlertId(null);
    setAlertName(extractedDraft.alertName);
    setSenderInput(extractedDraft.sender);
    setKeywordsInput(extractedDraft.keywords.join(', '));
    setDescriptionInput(extractedDraft.description);
    setCategoryInput(extractedDraft.category);
    setComboInput(extractedDraft.notificationCombo);
    setKeepMonitoringInput(false);
    setCreatorMode('text');
  };

  const handleSaveTextForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = alertName.trim();
    if (!cleanName) return;

    const existing = editingAlertId
      ? alerts.find((a) => a.id === editingAlertId)
      : undefined;

    const parsedKeywords = keywordsInput
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    const todayLabel = new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const saved: MessageWatchAlert = {
      id: existing?.id ?? `watch-${Date.now()}`,
      alertName: cleanName,
      sender: senderInput.trim() || 'Any Sender',
      keywords: parsedKeywords,
      description:
        descriptionInput.trim() ||
        `Notify me when a message about ${cleanName} arrives.`,
      category: categoryInput,
      status: existing ? existing.status : 'active',
      keepMonitoring: keepMonitoringInput,
      createdAtLabel: existing?.createdAtLabel ?? todayLabel,
      notificationCombo: comboInput,
      matchedMessageIds: existing?.matchedMessageIds ?? [],
      lastMatchedAtLabel: existing?.lastMatchedAtLabel,
    };

    onSaveAlert(saved);
    setCreatorMode('closed');
    setEditingAlertId(null);
  };

  const activeCount = alerts.filter((a) => a.status === 'active').length;
  const receivedAlerts = alerts.filter((a) => a.matchedMessageIds.length > 0);

  const handleRunPresetSimulation = (preset: SimulatedSmsPreset) => {
    onSimulateIncomingMessage({
      sender: preset.sender,
      title: preset.title,
      body: preset.body,
      category: preset.category,
      importance: preset.importance,
      simpleHinglish: preset.simpleHinglish,
      simpleHi: preset.simpleHi,
      simpleEn: preset.simpleEn,
    });
  };

  const handleRunCustomSimulation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSmsSender.trim() || !customSmsBody.trim()) return;
    onSimulateIncomingMessage({
      sender: customSmsSender.trim(),
      title: `${customSmsSender.trim()} Notification`,
      body: customSmsBody.trim(),
      category: 'Other',
      importance: 'important',
    });
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Intezaar Wale Messages
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1">
              Tell VaaniSetu which message you are waiting for. We will notify you when it arrives.
            </p>
          </div>

          <button
            type="button"
            onClick={openNewAlertVoice}
            className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-5 h-5" />
            <span>Add New Message Alert</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Message Watch sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'alerts'}
            onClick={() => setActiveTab('alerts')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors tabular-nums ${
              activeTab === 'alerts'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Active Alerts ({activeCount})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => setActiveTab('history')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors tabular-nums ${
              activeTab === 'history'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Matched & History ({events.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preferences'}
            onClick={() => {
              setCreatorMode('closed');
              setActiveTab('preferences');
            }}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors ${
              activeTab === 'preferences'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Settings2 className="w-4 h-4" />
            <span>Notification Preferences</span>
          </button>
        </div>
      </section>

      {/* CREATOR PANEL (Voice or Text) */}
      {activeTab === 'alerts' && creatorMode !== 'closed' && (
        <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-5">
          {/* Switch between Option A (Voice) and Option B (Text) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openNewAlertVoice}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-bold whitespace-nowrap transition-colors ${
                  creatorMode === 'voice' || creatorMode === 'voice_confirm'
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                Bolkar Alert Banayein (Voice)
              </button>
              <button
                type="button"
                onClick={openNewAlertText}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-bold whitespace-nowrap transition-colors ${
                  creatorMode === 'text'
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                Likhkar Banayein (Text)
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                stopVoiceCapture();
                setCreatorMode('closed');
              }}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold"
            >
              Cancel
            </button>
          </div>

          {/* OPTION A: VOICE-BASED ALERT CREATION */}
          {creatorMode === 'voice' && (
            <div className="space-y-5">
              <div className="text-center space-y-3 py-2">
                <button
                  type="button"
                  onClick={isListening ? () => handleExtractFromCommand() : startVoiceRecording}
                  className={`mx-auto min-h-[112px] w-full max-w-sm px-6 py-5 rounded-3xl flex flex-col items-center justify-center gap-2 font-extrabold text-base shadow-md transition-all ${
                    isListening
                      ? 'bg-rose-700 hover:bg-rose-800 text-white'
                      : 'bg-teal-700 hover:bg-teal-800 text-white'
                  }`}
                >
                  {isListening ? (
                    <>
                      <Square className="w-9 h-9 fill-current" />
                      <span>Stop & Prepare Alert ({voiceSeconds}s)</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-10 h-10" />
                      <span>Bolkar Alert Banayein</span>
                    </>
                  )}
                </button>
                <p className="text-sm text-slate-600 max-w-lg mx-auto">
                  Speak naturally in Hindi, Hinglish, or English—tell us who will send the message and what it will say.
                </p>
              </div>

              {voiceError && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
                  {voiceError}
                </div>
              )}

              {/* Recognized speech or typed voice-command fallback */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600 block">
                  Recognized Request (or type / edit here)
                </label>
                <textarea
                  rows={3}
                  value={isListening ? `${voiceCommandText} ${voiceInterim}`.trim() : voiceCommandText}
                  onChange={(e) => {
                    voiceTextRef.current = e.target.value;
                    setVoiceCommandText(e.target.value);
                  }}
                  placeholder='e.g., "Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna."'
                  className="w-full p-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-teal-700"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={extracting || !(voiceCommandText.trim() || voiceInterim.trim())}
                    onClick={() => handleExtractFromCommand()}
                    className="min-h-[46px] px-5 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold text-sm flex items-center gap-2 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    <span>{extracting ? 'Understanding...' : 'Create Alert Preview'}</span>
                  </button>
                </div>
              </div>

              {/* Quick sample voice commands */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold text-slate-600">
                  Tap an example voice command to try immediately:
                </p>
                <div className="flex flex-col gap-2">
                  {voiceExamples.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => handleExtractFromCommand(ex)}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-left text-sm font-medium text-slate-800 transition-colors"
                    >
                      “{ex}”
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* VOICE CONFIRMATION SCREEN */}
          {creatorMode === 'voice_confirm' && extractedDraft && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-teal-50/80 border border-teal-200 space-y-3">
                <div className="flex items-center gap-2 text-teal-900 font-extrabold text-lg">
                  <CheckCircle2 className="w-6 h-6 text-teal-700 shrink-0" />
                  <h3>Your Message Alert Is Ready!</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-1">
                  <div>
                    <p className="text-xs font-semibold text-slate-600">Alert Name</p>
                    <p className="font-bold text-slate-900 text-base">
                      {extractedDraft.alertName}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-600">Sender</p>
                    <p className="font-bold text-slate-900 text-base">
                      {extractedDraft.sender}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-600">Keywords</p>
                    <p className="font-semibold text-slate-900">
                      {extractedDraft.keywords.join(', ') || 'Any message from sender'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-600">Notification</p>
                    <p className="font-semibold text-slate-900">
                      {formatComboLabel(extractedDraft.notificationCombo)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleConfirmVoiceDraft}
                  className="min-h-[50px] px-5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base flex items-center justify-center gap-2 transition-colors"
                >
                  <Check className="w-5 h-5" />
                  <span>Confirm Alert</span>
                </button>

                <button
                  type="button"
                  onClick={handleEditVoiceDraft}
                  className="min-h-[50px] px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-base flex items-center justify-center gap-2 transition-colors"
                >
                  <Edit3 className="w-5 h-5" />
                  <span>Edit Details</span>
                </button>
              </div>
            </div>
          )}

          {/* OPTION B: TEXT-BASED ALERT CREATION */}
          {creatorMode === 'text' && (
            <form onSubmit={handleSaveTextForm} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-sm font-bold text-slate-800 block">
                    1. Alert Name *
                  </span>
                  <input
                    type="text"
                    required
                    value={alertName}
                    onChange={(e) => setAlertName(e.target.value)}
                    placeholder="e.g., University Result"
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-teal-700"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-bold text-slate-800 block">
                    2. Sender Name / Sender ID
                  </span>
                  <input
                    type="text"
                    value={senderInput}
                    onChange={(e) => setSenderInput(e.target.value)}
                    placeholder="e.g., University, DICC, SBI"
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-teal-700"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-bold text-slate-800 block">
                  3. Expected Keywords (comma separated)
                </span>
                <input
                  type="text"
                  value={keywordsInput}
                  onChange={(e) => setKeywordsInput(e.target.value)}
                  placeholder="e.g., Result, Examination, Marks"
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-teal-700"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-bold text-slate-800 block">
                  4. Description of the message you are waiting for
                </span>
                <textarea
                  rows={2}
                  value={descriptionInput}
                  onChange={(e) => setDescriptionInput(e.target.value)}
                  placeholder="e.g., Notify me whenever I receive an examination result notification."
                  className="w-full p-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-base text-slate-900 focus:bg-white focus:border-teal-700"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-sm font-bold text-slate-800 block">
                    5. Notification Preference
                  </span>
                  <select
                    value={comboInput}
                    onChange={(e) => setComboInput(e.target.value as NotificationCombo)}
                    className="w-full min-h-[48px] px-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900"
                  >
                    {COMBO_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-bold text-slate-800 block">
                    Category
                  </span>
                  <select
                    value={categoryInput}
                    onChange={(e) => setCategoryInput(e.target.value as MessageCategory)}
                    className="w-full min-h-[48px] px-3.5 rounded-2xl bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={keepMonitoringInput}
                  onChange={(e) => setKeepMonitoringInput(e.target.checked)}
                  className="w-5 h-5 mt-0.5 accent-teal-700"
                />
                <span className="text-sm text-slate-800">
                  <span className="font-bold block">Keep monitoring for multiple messages</span>
                  Useful if you expect several updates from the same sender (e.g., university notices or bank transactions).
                </span>
              </label>

              <button
                type="submit"
                disabled={!alertName.trim()}
                className="w-full sm:w-auto min-h-[50px] px-6 rounded-2xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white font-bold text-base flex items-center justify-center gap-2 transition-colors"
              >
                <Save className="w-5 h-5" />
                <span>Save Alert</span>
              </button>
            </form>
          )}
        </section>
      )}

      {/* TAB 1: ACTIVE & SAVED ALERTS */}
      {activeTab === 'alerts' && (
        <div className="space-y-4">
          {alerts.length === 0 ? (
            <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
              <p className="text-lg font-bold text-slate-900">
                No message alerts created yet.
              </p>
              <p className="text-sm text-slate-600">
                Tap “Add New Message Alert” to speak or type what message you are waiting for.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => {
                const matchedMsgs = alert.matchedMessageIds
                  .map((id) => messages.find((m) => m.id === id))
                  .filter((m): m is VaaniMessage => Boolean(m));

                const statusText =
                  alert.status === 'received'
                    ? 'Message Received ✓'
                    : alert.status === 'paused'
                      ? 'Paused'
                      : 'Actively Monitoring';

                const statusColor =
                  alert.status === 'received'
                    ? 'text-emerald-800'
                    : alert.status === 'paused'
                      ? 'text-slate-600'
                      : 'text-teal-800';

                return (
                  <div
                    key={alert.id}
                    className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        {/* Unboxed metadata line */}
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span className={statusColor}>{statusText}</span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-600">Sender: {alert.sender}</span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500 font-medium">
                            Created {alert.createdAtLabel}
                          </span>
                        </div>

                        <h3 className="text-lg font-extrabold text-slate-900">
                          {alert.alertName}
                        </h3>

                        <p className="text-sm text-slate-700">{alert.description}</p>

                        <p className="text-xs text-slate-600">
                          <span className="font-semibold">Keywords:</span>{' '}
                          {alert.keywords.length > 0
                            ? alert.keywords.join(', ')
                            : 'Any message from sender'}{' '}
                          · <span className="font-semibold">Notification:</span>{' '}
                          {formatComboLabel(alert.notificationCombo)}
                        </p>
                      </div>
                    </div>

                    {/* Matched Messages inside this Alert */}
                    {matchedMsgs.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <p className="text-xs font-bold text-emerald-800">
                          Received Matching Messages ({matchedMsgs.length})
                        </p>
                        {matchedMsgs.map((msg) => (
                          <button
                            key={msg.id}
                            type="button"
                            onClick={() => onOpenMessage(msg.id)}
                            className="w-full p-3 rounded-2xl bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-200 text-left flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">
                                {msg.title}
                              </p>
                              <p className="text-xs text-slate-600 truncate">
                                {msg.sender} · {msg.dateLabel}
                              </p>
                            </div>
                            <span className="text-xs font-bold text-emerald-800 shrink-0">
                              Open Message
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Alert Action Controls */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onTogglePauseAlert(alert.id)}
                        className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors"
                      >
                        {alert.status === 'active' ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Resume Monitoring</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleKeepMonitoring(alert.id)}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors ${
                          alert.keepMonitoring
                            ? 'bg-teal-50 border-teal-300 text-teal-900'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {alert.keepMonitoring ? 'Multi-Message: On' : 'Keep Monitoring'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditAlertText(alert)}
                        className="min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(alert.id)}
                        className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-700 flex items-center justify-center transition-colors"
                        aria-label={`Delete ${alert.alertName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {confirmDeleteId === alert.id && (
                      <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-rose-950">
                          Delete alert “{alert.alertName}”?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteAlert(alert.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[40px] px-3.5 rounded-xl bg-rose-700 text-white text-xs font-bold"
                          >
                            Yes, Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] px-3.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-semibold"
                          >
                            Keep
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Simulated Incoming SMS Tester & Web/Android Honesty Notice */}
          <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5 text-slate-700" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Test Message Arrival (Simulated SMS)
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                  {androidCaps.statusMessage}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {SIMULATED_SMS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleRunPresetSimulation(preset)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 font-bold text-xs sm:text-sm transition-colors"
                >
                  Simulate: {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowCustomSmsForm((v) => !v)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs sm:text-sm transition-colors"
              >
                {showCustomSmsForm ? 'Hide Custom SMS Test' : 'Custom SMS Test'}
              </button>
            </div>

            {showCustomSmsForm && (
              <form
                onSubmit={handleRunCustomSimulation}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
              >
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 block">
                    Simulated Sender
                  </span>
                  <input
                    type="text"
                    value={customSmsSender}
                    onChange={(e) => setCustomSmsSender(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 block">
                    Simulated SMS Content
                  </span>
                  <textarea
                    rows={2}
                    value={customSmsBody}
                    onChange={(e) => setCustomSmsBody(e.target.value)}
                    className="w-full p-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                  />
                </label>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm"
                >
                  Send Simulated SMS Now
                </button>
              </form>
            )}

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
              <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-800">
                  Android Native Integration Ready:
                </span>{' '}
                Full background SMS watching on Android uses{' '}
                <span className="font-mono-data">RECEIVE_SMS</span>,{' '}
                <span className="font-mono-data">READ_SMS</span>,{' '}
                <span className="font-mono-data">NotificationListenerService</span>, and{' '}
                <span className="font-mono-data">POST_NOTIFICATIONS</span>. Connected Gmail emails are also automatically checked when refreshed.
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: MATCHED MESSAGES & NOTIFICATION HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <section className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
            <h3 className="text-lg font-extrabold text-slate-900">
              Matched Alerts & Notification History ({events.length})
            </h3>

            {events.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <BellOff className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  No watched messages have arrived yet.
                </p>
                <p className="text-xs text-slate-500">
                  Try tapping a “Simulate” button on the Active Alerts tab to test instant detection and notification history.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-emerald-800">
                        {ev.alertName} · {ev.triggeredAtLabel}
                      </p>
                      <p className="text-base font-bold text-slate-900 mt-0.5">
                        {ev.messageTitle}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        From: {ev.sender} · Notified via: {ev.channelsUsed}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenMessage(ev.messageId)}
                      className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-teal-50 border border-slate-300 text-teal-900 font-bold text-xs sm:text-sm shrink-0"
                    >
                      Open Message
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {receivedAlerts.length > 0 && (
            <section className="p-5 rounded-3xl bg-white border border-slate-200 space-y-2">
              <h3 className="text-base font-extrabold text-slate-900">
                Alerts Marked Received ✓ ({receivedAlerts.length})
              </h3>
              {receivedAlerts.map((a) => (
                <p key={a.id} className="text-sm text-slate-700">
                  • <span className="font-bold">{a.alertName}</span> ({a.sender}) — Last matched{' '}
                  {a.lastMatchedAtLabel || 'recently'}
                </p>
              ))}
            </section>
          )}
        </div>
      )}

      {/* TAB 3: SPECIAL NOTIFICATION SETTINGS */}
      {activeTab === 'preferences' && (
        <div className="space-y-4">
          {/* D. Notification Combination */}
          <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Notification Combination
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                Choose how VaaniSetu alerts you by default when an expected message arrives.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COMBO_OPTIONS.map((opt) => {
                const selected = prefDraft.combination === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setPrefDraft((prev) => ({ ...prev, combination: opt.id }))
                    }
                    className={`min-h-[60px] p-3.5 rounded-2xl border text-left flex items-start justify-between gap-2.5 transition-colors ${
                      selected
                        ? 'bg-teal-50 border-teal-600'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    <div>
                      <p className="text-sm sm:text-base font-bold text-slate-900">
                        {language === 'hi' ? opt.labelHi : opt.label}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">{opt.shortDesc}</p>
                    </div>
                    {selected && <Check className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* A. Sound Notification */}
          <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  A. Sound Notification
                </h3>
                <p className="text-sm text-slate-600">
                  Play an alert chime when a watched message arrives
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefDraft.soundEnabled}
                onClick={() =>
                  setPrefDraft((prev) => ({
                    ...prev,
                    soundEnabled: !prev.soundEnabled,
                  }))
                }
                className={`min-h-[44px] px-4 rounded-xl font-bold text-sm transition-colors ${
                  prefDraft.soundEnabled
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {prefDraft.soundEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700 block">
                  Choose Notification Sound
                </span>
                <select
                  value={prefDraft.soundPreset}
                  onChange={(e) =>
                    setPrefDraft((prev) => ({
                      ...prev,
                      soundPreset: e.target.value as SoundPreset,
                    }))
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900"
                >
                  {SOUND_PRESETS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() =>
                  playNotificationSound(prefDraft.soundPreset, prefDraft.soundVolume)
                }
                className="min-h-[46px] px-4 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Volume2 className="w-4 h-4" />
                <span>Preview Sound</span>
              </button>
            </div>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs font-bold text-slate-700 tabular-nums">
                <span>Sound Volume</span>
                <span>{Math.round(prefDraft.soundVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1.0}
                step={0.1}
                value={prefDraft.soundVolume}
                onChange={(e) =>
                  setPrefDraft((prev) => ({
                    ...prev,
                    soundVolume: parseFloat(e.target.value),
                  }))
                }
                className="w-full h-3 bg-slate-200 rounded-lg accent-teal-700 cursor-pointer"
              />
            </label>
          </section>

          {/* B. Vibration */}
          <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">B. Vibration</h3>
                <p className="text-sm text-slate-600">
                  Vibrate phone when your expected message arrives
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefDraft.vibrationEnabled}
                onClick={() =>
                  setPrefDraft((prev) => ({
                    ...prev,
                    vibrationEnabled: !prev.vibrationEnabled,
                  }))
                }
                className={`min-h-[44px] px-4 rounded-xl font-bold text-sm transition-colors ${
                  prefDraft.vibrationEnabled
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {prefDraft.vibrationEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {VIBRATION_PATTERNS.map((pat) => {
                const active = prefDraft.vibrationPattern === pat.id;
                return (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() =>
                      setPrefDraft((prev) => ({
                        ...prev,
                        vibrationPattern: pat.id as VibrationPatternType,
                      }))
                    }
                    className={`min-h-[46px] px-3.5 rounded-xl border text-sm font-bold transition-colors ${
                      active
                        ? 'bg-teal-50 border-teal-600 text-teal-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pat.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const ok = triggerVibration(prefDraft.vibrationPattern);
                  setVibrationTestNote(
                    ok
                      ? 'Vibration triggered on your device.'
                      : 'Vibration preview works on supported mobile devices (browsers on desktop do not vibrate).'
                  );
                }}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-sm"
              >
                Test Vibration
              </button>
              {vibrationTestNote && (
                <span className="text-xs text-slate-600">{vibrationTestNote}</span>
              )}
            </div>
          </section>

          {/* C. Voice Notification */}
          <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  C. Voice Notification
                </h3>
                <p className="text-sm text-slate-600">
                  VaaniSetu speaks aloud when your watched message arrives
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefDraft.voiceEnabled}
                onClick={() =>
                  setPrefDraft((prev) => ({
                    ...prev,
                    voiceEnabled: !prev.voiceEnabled,
                  }))
                }
                className={`min-h-[44px] px-4 rounded-xl font-bold text-sm transition-colors ${
                  prefDraft.voiceEnabled
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {prefDraft.voiceEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700 block">
                  Announcement Language
                </span>
                <select
                  value={prefDraft.voiceLanguage}
                  onChange={(e) =>
                    setPrefDraft((prev) => ({
                      ...prev,
                      voiceLanguage: e.target.value as LanguageCode,
                    }))
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      buildArrivalAnnouncement('DRCC Scholarship', prefDraft.voiceLanguage),
                      prefDraft.voiceLanguage,
                      prefDraft.voiceSpeed,
                      undefined,
                      undefined,
                      prefDraft.voiceVolume
                    )
                  }
                  className="w-full min-h-[46px] px-4 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Preview Voice Announcement</span>
                </button>
              </div>
            </div>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs font-bold text-slate-700 tabular-nums">
                <span>Voice Announcement Speed</span>
                <span>{formatSpeechRate(prefDraft.voiceSpeed)}× Speed</span>
              </div>
              <input
                type="range"
                min={MIN_SPEECH_RATE}
                max={MAX_SPEECH_RATE}
                step={SPEECH_RATE_STEP}
                value={prefDraft.voiceSpeed}
                onChange={(e) =>
                  setPrefDraft((prev) => ({
                    ...prev,
                    voiceSpeed: normalizeSpeechRate(parseFloat(e.target.value)),
                  }))
                }
                className="w-full h-3 bg-slate-200 rounded-lg accent-teal-700 cursor-pointer"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs font-bold text-slate-700 tabular-nums">
                <span>Announcement Volume</span>
                <span>{Math.round(prefDraft.voiceVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1.0}
                step={0.1}
                value={prefDraft.voiceVolume}
                onChange={(e) =>
                  setPrefDraft((prev) => ({
                    ...prev,
                    voiceVolume: parseFloat(e.target.value),
                  }))
                }
                className="w-full h-3 bg-slate-200 rounded-lg accent-teal-700 cursor-pointer"
              />
            </label>
          </section>

          <button
            type="button"
            onClick={() => onSavePreferences(prefDraft)}
            className="w-full min-h-[52px] px-6 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <Save className="w-5 h-5" />
            <span>Save Preferences</span>
          </button>
        </div>
      )}
    </div>
  );
};
