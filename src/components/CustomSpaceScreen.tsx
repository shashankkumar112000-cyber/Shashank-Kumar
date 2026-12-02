import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  Edit3,
  Eye,
  EyeOff,
  IndianRupee,
  MessageSquareText,
  Mic,
  Plus,
  Save,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CustomTracker,
  DeadlineTask,
  LanguageCode,
  SmsConnectionMode,
  TrackerTopic,
  VaaniMessage,
} from '../types/vaani';
import {
  TRACKER_PRESETS,
  TRACKER_TOPIC_OPTIONS,
  evaluateCustomTracker,
} from '../services/customTrackerMatcher';
import { extractPaymentTransactions } from '../services/moneyParser';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../services/voiceService';

interface CustomSpaceScreenProps {
  trackers: CustomTracker[];
  initialTrackerId?: string;
  messages: VaaniMessage[];
  deadlines: DeadlineTask[];
  smsMode: SmsConnectionMode;
  language: LanguageCode;
  speechRate: number;
  onSaveTracker: (tracker: CustomTracker) => void;
  onDeleteTracker: (trackerId: string) => void;
  isTrackerHidden?: (trackerId: string) => boolean;
  onToggleHideTracker?: (trackerId: string) => void;
  onOpenMessage: (messageId: string) => void;
  onOpenDeadlines: () => void;
}

export const CustomSpaceScreen: React.FC<CustomSpaceScreenProps> = ({
  trackers,
  initialTrackerId,
  messages,
  deadlines,
  smsMode,
  language,
  speechRate,
  onSaveTracker,
  onDeleteTracker,
  isTrackerHidden,
  onToggleHideTracker,
  onOpenMessage,
  onOpenDeadlines,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialTrackerId && trackers.some((t) => t.id === initialTrackerId)) {
      return initialTrackerId;
    }
    return trackers[0]?.id ?? null;
  });

  const [isFormOpen, setIsFormOpen] = useState<boolean>(trackers.length === 0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Builder form state
  const [presetRole, setPresetRole] = useState<CustomTracker['presetRole']>('patient');
  const [nameInput, setNameInput] = useState('Meri Sehat & Dawai');
  const [topicsInput, setTopicsInput] = useState<TrackerTopic[]>(['healthcare', 'deadlines']);
  const [keywordsInput, setKeywordsInput] = useState('doctor, hospital, medicine, sugar');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [listeningField, setListeningField] = useState<'name' | 'keywords' | null>(null);

  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (initialTrackerId && trackers.some((t) => t.id === initialTrackerId)) {
      setSelectedId(initialTrackerId);
      setIsFormOpen(false);
      return;
    }
    setSelectedId((prev) => {
      if (prev && trackers.some((t) => t.id === prev)) return prev;
      return trackers[0]?.id ?? null;
    });
  }, [initialTrackerId, trackers]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (recognizerRef.current) {
        try {
          recognizerRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const transactions = useMemo(
    () => extractPaymentTransactions(messages, smsMode),
    [messages, smsMode]
  );

  const activeTracker =
    trackers.find((t) => t.id === selectedId) ?? trackers[0] ?? null;

  const evaluation = useMemo(() => {
    if (!activeTracker) return null;
    return evaluateCustomTracker(
      activeTracker,
      messages,
      deadlines,
      transactions,
      language
    );
  }, [activeTracker, messages, deadlines, transactions, language]);

  const startNewBuilder = () => {
    stopSpeaking();
    setEditingId(null);
    const defaultPreset = TRACKER_PRESETS[0];
    setPresetRole(defaultPreset.id);
    setNameInput(language === 'hi' ? defaultPreset.defaultNameHi : defaultPreset.defaultName);
    setTopicsInput(defaultPreset.topics);
    setKeywordsInput(defaultPreset.keywords.join(', '));
    setIsFormOpen(true);
  };

  const startEditBuilder = (tracker: CustomTracker) => {
    stopSpeaking();
    setEditingId(tracker.id);
    setPresetRole(tracker.presetRole);
    setNameInput(tracker.name);
    setTopicsInput(tracker.topics);
    setKeywordsInput(tracker.keywords.join(', '));
    setIsFormOpen(true);
  };

  const applyPreset = (presetId: CustomTracker['presetRole']) => {
    const preset = TRACKER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setPresetRole(preset.id);
    setNameInput(language === 'hi' ? preset.defaultNameHi : preset.defaultName);
    setTopicsInput(preset.topics);
    setKeywordsInput(preset.keywords.join(', '));
  };

  const toggleTopic = (topicId: TrackerTopic) => {
    setTopicsInput((prev) =>
      prev.includes(topicId)
        ? prev.filter((t) => t !== topicId)
        : [...prev, topicId]
    );
  };

  const handleVoiceFill = (target: 'name' | 'keywords') => {
    if (listeningField === target && recognizerRef.current) {
      recognizerRef.current.stop();
      setListeningField(null);
      return;
    }
    if (!isSpeechRecognitionSupported()) return;
    const rec = createSpeechRecognizer(language);
    if (!rec) return;

    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const spoken = ev.results[0]?.[0]?.transcript?.trim() ?? '';
      if (!spoken) return;
      if (target === 'name') {
        setNameInput(spoken);
      } else {
        setKeywordsInput((prev) => (prev.trim() ? `${prev}, ${spoken}` : spoken));
      }
    };
    rec.onend = () => setListeningField(null);
    rec.onerror = () => setListeningField(null);
    recognizerRef.current = rec;
    setListeningField(target);
    rec.start();
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName || topicsInput.length === 0) return;

    const parsedKeywords = keywordsInput
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    const newTracker: CustomTracker = {
      id: editingId ?? `tracker-${Date.now()}`,
      name: cleanName,
      presetRole,
      topics: topicsInput,
      keywords: parsedKeywords,
      createdAtLabel: editingId
        ? activeTracker?.createdAtLabel ?? 'Updated today'
        : 'Created today',
    };

    onSaveTracker(newTracker);
    setSelectedId(newTracker.id);
    setIsFormOpen(false);
    setEditingId(null);
  };

  const handleToggleSpeakSummary = () => {
    if (!evaluation) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    } else {
      speakText(
        evaluation.summaryText,
        language,
        speechRate,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Switcher Bar when trackers exist */}
      {trackers.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {trackers.map((tr) => {
              const active = !isFormOpen && activeTracker?.id === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setIsSpeaking(false);
                    setSelectedId(tr.id);
                    setIsFormOpen(false);
                    setConfirmDeleteId(null);
                  }}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tr.name}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={startNewBuilder}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Section</span>
          </button>
        </div>
      )}

      {/* BUILDER / CUSTOMIZE FORM */}
      {isFormOpen && (
        <form
          onSubmit={handleSave}
          className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-5"
        >
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              {editingId ? 'Edit Your Section' : 'Apna Section Banayein'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1">
              Chunein ki VaaniSetu aapke SMS, emails aur bills mein se kya regular monitor kare.
            </p>
          </div>

          {/* Step 1: Role Presets */}
          <div className="space-y-2.5">
            <p className="text-sm font-bold text-slate-800">
              1. Aasan Template Chunein (Optional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TRACKER_PRESETS.map((preset) => {
                const active = presetRole === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-colors ${
                      active
                        ? 'bg-teal-50 border-teal-600'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    <p className="text-base font-bold text-slate-900">
                      {language === 'hi' ? preset.labelHi : preset.label}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{preset.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Section Name */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-800 block">
              2. Apne Section Ka Naam Likhein
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g., Meri Dawai, Dukaan Orders, Exam Notice"
                required
                className="flex-1 min-h-[48px] px-4 rounded-2xl bg-slate-50 border border-slate-300 text-base font-semibold text-slate-900 focus:bg-white focus:border-teal-700"
              />
              {isSpeechRecognitionSupported() && (
                <button
                  type="button"
                  onClick={() => handleVoiceFill('name')}
                  className={`min-h-[48px] min-w-[48px] rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                    listeningField === 'name'
                      ? 'bg-rose-700 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                  }`}
                  aria-label="Speak section name"
                >
                  {listeningField === 'name' ? (
                    <Square className="w-5 h-5 fill-current" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Step 3: Topics to Monitor */}
          <div className="space-y-2.5">
            <p className="text-sm font-bold text-slate-800">
              3. Kya Track Karna Hai? (Chunein)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TRACKER_TOPIC_OPTIONS.map((topic) => {
                const selected = topicsInput.includes(topic.id);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => toggleTopic(topic.id)}
                    className={`min-h-[56px] p-3.5 rounded-2xl border text-left flex items-start justify-between gap-2.5 transition-colors ${
                      selected
                        ? 'bg-teal-50 border-teal-600'
                        : 'bg-white hover:bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <p className="text-sm sm:text-base font-bold text-slate-900">
                        {language === 'hi' ? topic.labelHi : topic.label}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">{topic.description}</p>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                        selected
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      {selected && <Check className="w-4 h-4" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 4: Optional Keywords */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-800 block">
              4. Khaas Shabd / Keywords (Optional)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={keywordsInput}
                onChange={(e) => setKeywordsInput(e.target.value)}
                placeholder="e.g., doctor, medicine, electricity, exam"
                className="flex-1 min-h-[48px] px-4 rounded-2xl bg-slate-50 border border-slate-300 text-sm sm:text-base text-slate-900 focus:bg-white focus:border-teal-700"
              />
              {isSpeechRecognitionSupported() && (
                <button
                  type="button"
                  onClick={() => handleVoiceFill('keywords')}
                  className={`min-h-[48px] min-w-[48px] rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                    listeningField === 'keywords'
                      ? 'bg-rose-700 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                  }`}
                  aria-label="Speak keywords"
                >
                  {listeningField === 'keywords' ? (
                    <Square className="w-5 h-5 fill-current" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Separate words with commas. VaaniSetu automatically watches incoming SMS & Gmail for these.
            </p>
          </div>

          {/* Save / Cancel */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={!nameInput.trim() || topicsInput.length === 0}
              className="min-h-[50px] px-6 rounded-2xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white font-bold text-base flex items-center gap-2 transition-colors"
            >
              <Save className="w-5 h-5" />
              <span>Save Section</span>
            </button>

            {trackers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setIsFormOpen(false);
                  setEditingId(null);
                }}
                className="min-h-[50px] px-5 rounded-2xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold text-sm transition-colors"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {/* ACTIVE TRACKER DASHBOARD */}
      {!isFormOpen && activeTracker && evaluation && (
        <div className="space-y-5">
          {/* Tracker Header & Customize Actions */}
          <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-teal-800">
                  Personalized Tracker · Auto-Updated from Messages
                </p>
                <h2 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                  {activeTracker.name}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Monitoring:{' '}
                  {activeTracker.topics
                    .map(
                      (tid) =>
                        TRACKER_TOPIC_OPTIONS.find((o) => o.id === tid)?.label ?? tid
                    )
                    .join(' · ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onToggleHideTracker && (
                  <button
                    type="button"
                    onClick={() => onToggleHideTracker(activeTracker.id)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm flex items-center gap-1.5 transition-colors"
                  >
                    {isTrackerHidden?.(activeTracker.id) ? (
                      <>
                        <Eye className="w-4 h-4 text-teal-700" />
                        <span>Unhide on Home</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-4 h-4" />
                        <span>Hide</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startEditBuilder(activeTracker)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm flex items-center gap-1.5 transition-colors"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Customize</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeTracker.id)}
                  className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-700 flex items-center justify-center transition-colors"
                  aria-label="Delete section"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {confirmDeleteId === activeTracker.id && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-rose-950">
                  Delete “{activeTracker.name}”?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteTracker(activeTracker.id);
                      setConfirmDeleteId(null);
                      if (trackers.length <= 1) {
                        setIsFormOpen(true);
                      }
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
          </section>

          {/* Auto-Summary Card with Voice Playback */}
          <section className="p-5 sm:p-6 rounded-3xl bg-teal-50/80 border border-teal-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-extrabold text-teal-950">
                Simple Summary ({evaluation.totalCount} matching items)
              </h3>
              <button
                type="button"
                onClick={handleToggleSpeakSummary}
                className="min-h-[46px] px-4 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center gap-2 transition-colors"
              >
                {isSpeaking ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Stop Voice</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Sunein · Hear Summary</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed">
              {evaluation.summaryText}
            </p>
          </section>

          {/* Organized Section 1: Matching Messages */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <MessageSquareText className="w-5 h-5 text-teal-700" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Matching Messages ({evaluation.matchedMessages.length})
              </h3>
            </div>

            {evaluation.matchedMessages.length === 0 ? (
              <div className="p-5 rounded-3xl bg-white border border-slate-200 text-sm text-slate-600">
                No matching messages yet. New matching SMS or Gmail messages will appear here automatically.
              </div>
            ) : (
              evaluation.matchedMessages.map((msg) => {
                const meaning =
                  language === 'hi'
                    ? msg.simpleExplanation.hi
                    : language === 'en'
                      ? msg.simpleExplanation.en
                      : msg.simpleExplanation.hinglish;
                return (
                  <div
                    key={msg.id}
                    className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenMessage(msg.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-xs font-medium text-slate-600">
                        {msg.category} · {msg.dateLabel}
                      </p>
                      <h4 className="mt-1 text-base sm:text-lg font-bold text-slate-900">
                        {msg.title}
                      </h4>
                      <p className="mt-1 text-sm text-slate-700">{meaning}</p>
                    </button>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakText(meaning, language, speechRate)}
                        className="min-h-[44px] min-w-[44px] rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 flex items-center justify-center"
                        aria-label={`Hear ${msg.title}`}
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenMessage(msg.id)}
                        className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-slate-100 text-slate-500 flex items-center justify-center"
                        aria-label={`Open ${msg.title}`}
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>

          {/* Organized Section 2: Matching Deadlines */}
          {evaluation.matchedDeadlines.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-rose-700" />
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Tracked Deadlines ({evaluation.matchedDeadlines.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onOpenDeadlines}
                  className="text-xs font-bold text-teal-800 hover:underline"
                >
                  Open All Deadlines
                </button>
              </div>

              {evaluation.matchedDeadlines.map((dl) => (
                <div
                  key={dl.id}
                  className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-600">
                      {dl.completed ? 'Completed' : dl.deadlineLabel}
                    </p>
                    <h4 className="mt-0.5 text-base font-bold text-slate-900">
                      {language === 'hi' ? dl.titleHi : dl.title}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">{dl.sourceName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        `${language === 'hi' ? dl.titleHi : dl.title}. ${dl.deadlineLabel}`,
                        language,
                        speechRate
                      )
                    }
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center shrink-0"
                    aria-label={`Hear deadline ${dl.title}`}
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </section>
          )}

          {/* Organized Section 3: Matching Payments */}
          {evaluation.matchedTransactions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <IndianRupee className="w-5 h-5 text-emerald-700" />
                <h3 className="text-lg font-extrabold text-slate-900">
                  Related Payments ({evaluation.matchedTransactions.length})
                </h3>
              </div>

              {evaluation.matchedTransactions.slice(0, 6).map((tx) => (
                <div
                  key={tx.id}
                  className="p-4 rounded-3xl bg-white border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-600">
                      {tx.direction === 'received' ? 'Received' : tx.category} · {tx.dateLabel}
                    </p>
                    <p className="text-base font-bold text-slate-900 truncate">
                      {tx.counterparty}
                    </p>
                    <p className="text-xs text-slate-600">{tx.purpose}</p>
                  </div>
                  <span
                    className={`text-lg font-extrabold tabular-nums shrink-0 ${
                      tx.direction === 'received' ? 'text-emerald-800' : 'text-slate-900'
                    }`}
                  >
                    {tx.direction === 'received' ? '+' : '-'}₹
                    {Math.round(tx.amount).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
