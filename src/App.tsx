import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  EyeOff,
  Globe,
  History,
  Home,
  Link2,
  MessageSquareText,
  Mic,
  Pause,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import type {
  AudioDigestItem,
  AudioDigestPreferences,
  ConnectedGmailAccount,
  ConversationSession,
  CustomTracker,
  DeadlineStatus,
  DeadlineTask,
  DetectedNotificationTransaction,
  GmailConnectionMode,
  IncomingPaymentNotificationPayload,
  LanguageCode,
  MessageCategory,
  MessageWatchAlert,
  MessageWatchEvent,
  MessageWatchPreferences,
  NavEntry,
  NewsletterItem,
  OfferCategory,
  OfferDateFilter,
  PaymentAppId,
  ScreenName,
  SmartExpenseTrackingState,
  SmsConnectionMode,
  VaaniMessage,
} from './types/vaani';
import {
  DEMO_MESSAGES,
  INITIAL_CONVERSATIONS,
  INITIAL_DEADLINES,
  SUPPORTED_LANGUAGES,
  getUiCopy,
} from './data/demoData';
import {
  DEFAULT_FIREBASE_APP_NAME,
  connectGmailAccountOAuth,
  disconnectGmailAccountAuth,
  getAccountAccessToken,
  initAuth,
  setAccountAccessToken,
  subscribeAuthUser,
} from './services/firebaseAuth';
import {
  getUserStorageScope,
  loadAudioDigestPlayedIdsForUser,
  loadAudioDigestPrefsForUser,
  loadConnectedGmailAccounts,
  loadHiddenFeaturesForUser,
  loadPinnedHomeMessageIdForUser,
  loadSmartExpenseStateForUser,
  saveAudioDigestPlayedIdsForUser,
  saveAudioDigestPrefsForUser,
  saveConnectedGmailAccounts,
  saveHiddenFeaturesForUser,
  savePinnedHomeMessageIdForUser,
  saveSmartExpenseStateForUser,
} from './services/userStorage';
import {
  drainQueuedAndroidPaymentNotifications,
  getAndroidNotificationRuntimeStatus,
  openAndroidNotificationSettings,
  syncConnectedAppsToAndroidBridge,
  type AndroidNotificationRuntimeStatus,
} from './services/androidNotificationBridge';
import { parsePaymentNotification } from './services/paymentNotificationParser';
import {
  GmailAuthError,
  fetchLiveGmailMessages,
  type AssistantResponse,
} from './services/assistantClient';
import {
  DEFAULT_SPEECH_RATE,
  normalizeSpeechRate,
  prefetchDigestSpeech,
  speakDigestText,
  stopDigestSpeech,
  stopSpeaking,
  subscribeStandaloneSpeechStart,
  unlockAudioPlayback,
} from './services/voiceService';
import {
  buildPersonalisedAudioDigest,
  splitSpeechIntoSentences,
} from './services/audioDigestBuilder';
import {
  DEFAULT_WATCH_PREFERENCES,
  INITIAL_WATCH_ALERTS,
  doesMessageMatchAlert,
  extractDeadlineFromIncomingMessage,
  triggerWatchNotification,
} from './services/messageWatchEngine';
import { VoiceAssistantModal } from './components/VoiceAssistantModal';
import { HomeScreen } from './components/HomeScreen';
import { MessagesScreen } from './components/MessagesScreen';
import { MessageDetailScreen } from './components/MessageDetailScreen';
import { DeadlinesScreen } from './components/DeadlinesScreen';
import { UpdatesScreen } from './components/UpdatesScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { ConversationDetailScreen } from './components/ConversationDetailScreen';
import { LanguageSettingsScreen } from './components/LanguageSettingsScreen';
import { ConnectedAccountsScreen } from './components/ConnectedAccountsScreen';
import { MoneySummaryScreen } from './components/MoneySummaryScreen';
import { CustomSpaceScreen } from './components/CustomSpaceScreen';
import { MessageWatchScreen } from './components/MessageWatchScreen';
import { MessageWatchArrivalModal } from './components/MessageWatchArrivalModal';
import { FamilyConnectScreen } from './components/FamilyConnectScreen';
import {
  NewsletterScreen,
  type NewsletterDatePreset,
} from './components/NewsletterScreen';
import { NewsletterDetailScreen } from './components/NewsletterDetailScreen';
import { fetchLiveGmailNewsletters } from './services/newsletterClient';
import { getDemoNewsletters } from './data/demoNewsletters';
import { OfferBoxScreen } from './components/OfferBoxScreen';
import { OfferBoxDetailScreen } from './components/OfferBoxDetailScreen';
import { getDemoOffers } from './data/demoOffers';
import { extractOffersFromAuthorizedMessages } from './services/offerExtractor';
import { HiddenFeaturesScreen } from './components/HiddenFeaturesScreen';
import { AudioDigestSettingsModal } from './components/AudioDigestSettingsModal';
import {
  AudioDigestPlayerBar,
  type AudioDigestStatus,
} from './components/AudioDigestPlayerBar';

const CUSTOM_TRACKERS_STORAGE_KEY = 'vaanisetu_custom_trackers_v1';
const SPEECH_RATE_STORAGE_KEY = 'vaanisetu_speech_rate_v1';
const WATCH_ALERTS_STORAGE_KEY = 'vaanisetu_watch_alerts_v1';
const WATCH_PREFS_STORAGE_KEY = 'vaanisetu_watch_prefs_v1';
const WATCH_EVENTS_STORAGE_KEY = 'vaanisetu_watch_events_v1';
const SIMULATED_SMS_STORAGE_KEY = 'vaanisetu_watch_sim_sms_v1';

export default function App() {
  // Navigation stack preserves context on Back
  const [navStack, setNavStack] = useState<NavEntry[]>([{ screen: 'home' }]);

  // Preferences
  const [language, setLanguage] = useState<LanguageCode>('hinglish');
  const [speechRate, setSpeechRate] = useState<number>(() => {
    try {
      const raw = window.localStorage.getItem(SPEECH_RATE_STORAGE_KEY);
      if (raw !== null) {
        return normalizeSpeechRate(parseFloat(raw));
      }
    } catch {
      // ignore storage read errors
    }
    return DEFAULT_SPEECH_RATE;
  });
  const [autoSpeak, setAutoSpeak] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(SPEECH_RATE_STORAGE_KEY, String(speechRate));
    } catch {
      // ignore storage quota issues
    }
  }, [speechRate]);

  // Preserved list filters
  const [messageCategory, setMessageCategory] = useState<'All' | MessageCategory>('All');
  const [deadlineFilter, setDeadlineFilter] = useState<'all' | DeadlineStatus>('all');

  // Connected accounts state (supports 1, 2, 3, 4+ independent Gmail accounts)
  const [gmailAccounts, setGmailAccounts] = useState<ConnectedGmailAccount[]>(() =>
    loadConnectedGmailAccounts()
  );
  const gmailAccountsRef = useRef<ConnectedGmailAccount[]>(gmailAccounts);
  gmailAccountsRef.current = gmailAccounts;

  useEffect(() => {
    saveConnectedGmailAccounts(gmailAccounts);
  }, [gmailAccounts]);

  const [gmailDemoSimulated, setGmailDemoSimulated] = useState(false);
  const [addingGmailAccount, setAddingGmailAccount] = useState(false);
  const [addGmailError, setAddGmailError] = useState<string | null>(null);
  const [liveGmailMessagesByAccount, setLiveGmailMessagesByAccount] = useState<
    Record<string, VaaniMessage[]>
  >({});
  const [smsMode, setSmsMode] = useState<SmsConnectionMode>('demo_simulated');

  const connectedGmailEmails = useMemo(
    () => gmailAccounts.map((acc) => acc.email),
    [gmailAccounts]
  );

  const gmailMode: GmailConnectionMode =
    gmailAccounts.length > 0
      ? 'oauth_live'
      : gmailDemoSimulated
        ? 'demo_simulated'
        : 'disconnected';

  const liveGmailMessages = useMemo(() => {
    const all: VaaniMessage[] = [];
    const seenIds = new Set<string>();
    for (const acc of gmailAccounts) {
      const accMsgs = liveGmailMessagesByAccount[acc.id] ?? [];
      for (const m of accMsgs) {
        if (!seenIds.has(m.id)) {
          seenIds.add(m.id);
          all.push(m);
        }
      }
    }
    return all;
  }, [gmailAccounts, liveGmailMessagesByAccount]);

  // Newsletter Padhein state (preloaded demonstration newsletters + optional live Gmail newsletters)
  const demoNewsletters = useMemo(() => getDemoNewsletters(), []);
  const [liveNewslettersByAccount, setLiveNewslettersByAccount] = useState<
    Record<string, NewsletterItem[]>
  >({});
  const [newslettersLoading, setNewslettersLoading] = useState(false);
  const [newslettersError, setNewslettersError] = useState<string | null>(null);
  const [newsletterDatePreset, setNewsletterDatePreset] =
    useState<NewsletterDatePreset>('all');
  const [newsletterDateFilter, setNewsletterDateFilter] = useState('');
  const [newsletterDateResults, setNewsletterDateResults] = useState<
    NewsletterItem[] | null
  >(null);
  const [newsletterDateSearchLoading, setNewsletterDateSearchLoading] = useState(false);

  const liveNewsletters = useMemo(() => {
    const all: NewsletterItem[] = [];
    const seenIds = new Set<string>();
    for (const acc of gmailAccounts) {
      const accItems = liveNewslettersByAccount[acc.id] ?? [];
      for (const item of accItems) {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          all.push(item);
        }
      }
    }
    return all;
  }, [gmailAccounts, liveNewslettersByAccount]);

  const combinedNewsletters = useMemo(
    () => [...liveNewsletters, ...demoNewsletters],
    [liveNewsletters, demoNewsletters]
  );

  // OfferBox (Offers Padhein) state (16 preloaded sample offers + live authorised Gmail promos)
  const demoOffers = useMemo(() => getDemoOffers(), []);
  const [offerCategory, setOfferCategory] = useState<'All Offers' | OfferCategory>(
    'All Offers'
  );
  const [offerDateFilter, setOfferDateFilter] = useState<OfferDateFilter>('all');

  const combinedOffers = useMemo(() => {
    const liveExtracted =
      gmailMode === 'oauth_live'
        ? extractOffersFromAuthorizedMessages(liveGmailMessages)
        : [];
    return [...liveExtracted, ...demoOffers];
  }, [gmailMode, liveGmailMessages, demoOffers]);

  // Deadlines, Conversations & Custom Trackers
  const [deadlines, setDeadlines] = useState<DeadlineTask[]>(INITIAL_DEADLINES);
  const [conversations, setConversations] =
    useState<ConversationSession[]>(INITIAL_CONVERSATIONS);
  const [customTrackers, setCustomTrackers] = useState<CustomTracker[]>(() => {
    try {
      const raw = window.localStorage.getItem(CUSTOM_TRACKERS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CustomTracker[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CUSTOM_TRACKERS_STORAGE_KEY,
        JSON.stringify(customTrackers)
      );
    } catch {
      // ignore storage quota issues
    }
  }, [customTrackers]);

  // Message Watch (Intezaar Wale Messages) state
  const [watchAlerts, setWatchAlerts] = useState<MessageWatchAlert[]>(() => {
    try {
      const raw = window.localStorage.getItem(WATCH_ALERTS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as MessageWatchAlert[]) : INITIAL_WATCH_ALERTS;
    } catch {
      return INITIAL_WATCH_ALERTS;
    }
  });

  const [watchPrefs, setWatchPrefs] = useState<MessageWatchPreferences>(() => {
    try {
      const raw = window.localStorage.getItem(WATCH_PREFS_STORAGE_KEY);
      return raw
        ? ({
            ...DEFAULT_WATCH_PREFERENCES,
            ...(JSON.parse(raw) as Partial<MessageWatchPreferences>),
          })
        : DEFAULT_WATCH_PREFERENCES;
    } catch {
      return DEFAULT_WATCH_PREFERENCES;
    }
  });

  const [watchEvents, setWatchEvents] = useState<MessageWatchEvent[]>(() => {
    try {
      const raw = window.localStorage.getItem(WATCH_EVENTS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as MessageWatchEvent[]) : [];
    } catch {
      return [];
    }
  });

  const [simulatedSmsMessages, setSimulatedSmsMessages] = useState<VaaniMessage[]>(() => {
    try {
      const raw = window.localStorage.getItem(SIMULATED_SMS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as VaaniMessage[]) : [];
    } catch {
      return [];
    }
  });

  const [pendingArrival, setPendingArrival] = useState<{
    alert: MessageWatchAlert;
    message: VaaniMessage;
    channelsUsed: string;
  } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(WATCH_ALERTS_STORAGE_KEY, JSON.stringify(watchAlerts));
    } catch {
      // ignore
    }
  }, [watchAlerts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WATCH_PREFS_STORAGE_KEY, JSON.stringify(watchPrefs));
    } catch {
      // ignore
    }
  }, [watchPrefs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WATCH_EVENTS_STORAGE_KEY, JSON.stringify(watchEvents));
    } catch {
      // ignore
    }
  }, [watchEvents]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SIMULATED_SMS_STORAGE_KEY,
        JSON.stringify(simulatedSmsMessages)
      );
    } catch {
      // ignore
    }
  }, [simulatedSmsMessages]);

  // Voice modal state
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceMode, setVoiceMode] = useState<'voice' | 'type'>('voice');
  const [voiceInitialQuestion, setVoiceInitialQuestion] = useState<string | undefined>(
    undefined
  );
  const [voiceFocusedMessageId, setVoiceFocusedMessageId] = useState<string | undefined>(
    undefined
  );
  const [voiceActiveConversationId, setVoiceActiveConversationId] = useState<
    string | undefined
  >(undefined);

  // Toast feedback for manual actions
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  const watchAlertsRef = useRef(watchAlerts);
  const watchPrefsRef = useRef(watchPrefs);
  const watchEventsRef = useRef(watchEvents);
  watchAlertsRef.current = watchAlerts;
  watchPrefsRef.current = watchPrefs;
  watchEventsRef.current = watchEvents;

  const processIncomingWatchMatches = (incomingMsgs: VaaniMessage[]) => {
    if (incomingMsgs.length === 0) return;

    const currentAlerts = watchAlertsRef.current;
    const currentPrefs = watchPrefsRef.current;
    const currentEvents = watchEventsRef.current;

    const alreadyNotifiedKeys = new Set(
      currentEvents.map((e) => `${e.alertId}::${e.messageId}`)
    );

    const newlyTriggered: Array<{
      alert: MessageWatchAlert;
      message: VaaniMessage;
      channelsUsed: string;
    }> = [];

    const updatedAlerts = currentAlerts.map((alert) => {
      const matchedForThisAlert = incomingMsgs.filter(
        (m) =>
          !alreadyNotifiedKeys.has(`${alert.id}::${m.id}`) &&
          doesMessageMatchAlert(m, alert)
      );
      if (matchedForThisAlert.length === 0) return alert;

      const latestMsg = matchedForThisAlert[0];
      const channelsUsed = triggerWatchNotification(alert, latestMsg, currentPrefs);

      const nextAlert: MessageWatchAlert = {
        ...alert,
        status: alert.keepMonitoring ? 'active' : 'received',
        matchedMessageIds: [
          ...matchedForThisAlert.map((m) => m.id),
          ...alert.matchedMessageIds,
        ],
        lastMatchedAtLabel: latestMsg.dateLabel,
      };

      matchedForThisAlert.forEach((m) => {
        alreadyNotifiedKeys.add(`${alert.id}::${m.id}`);
      });

      newlyTriggered.push({
        alert: nextAlert,
        message: latestMsg,
        channelsUsed,
      });

      return nextAlert;
    });

    if (newlyTriggered.length > 0) {
      setWatchAlerts(updatedAlerts);
      const timeLabel = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const newEvents: MessageWatchEvent[] = newlyTriggered.map((item, idx) => ({
        id: `wev-${Date.now()}-${idx}`,
        alertId: item.alert.id,
        alertName: item.alert.alertName,
        messageId: item.message.id,
        messageTitle: item.message.title,
        sender: item.message.sender,
        triggeredAtLabel: `Today · ${timeLabel}`,
        channelsUsed: item.channelsUsed,
        dismissed: false,
      }));
      setWatchEvents((prev) => [...newEvents, ...prev]);

      // Also record arrival event in Conversation History
      const first = newlyTriggered[0];
      setConversations((prev) => [
        {
          id: `conv-watch-${Date.now()}`,
          title: `Message Watch: ${first.alert.alertName}`,
          language,
          updatedAtLabel: `Today · ${timeLabel}`,
          isDemo: false,
          contextMessageId: first.message.id,
          turns: [
            {
              id: `wt-${Date.now()}`,
              role: 'assistant',
              text: `Message Watch Alert (${first.alert.alertName}): Received "${first.message.title}" from ${first.message.sender}.`,
              timestampLabel: timeLabel,
              referencedMessageIds: [first.message.id],
            },
          ],
        },
        ...prev,
      ]);

      setPendingArrival(first);
    }
  };

  const formatSyncTimeLabel = (iso: string): string => {
    try {
      return new Date(iso).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Just now';
    }
  };

  const syncSingleGmailAccount = async (
    account: { id: string; email: string },
    token: string
  ): Promise<{ messageCount: number; newsletterCount: number }> => {
    setGmailAccounts((prev) =>
      prev.map((acc) =>
        acc.id === account.id ? { ...acc, isLoading: true, error: null } : acc
      )
    );

    try {
      const [msgs, newsletters] = await Promise.all([
        fetchLiveGmailMessages(token, { id: account.id, email: account.email }),
        fetchLiveGmailNewsletters(token, {
          sourceAccount: { id: account.id, email: account.email },
        }),
      ]);

      setLiveGmailMessagesByAccount((prev) => ({
        ...prev,
        [account.id]: msgs,
      }));
      setLiveNewslettersByAccount((prev) => ({
        ...prev,
        [account.id]: newsletters,
      }));
      processIncomingWatchMatches(msgs);

      const nowIso = new Date().toISOString();
      const timeLabel = formatSyncTimeLabel(nowIso);
      setGmailAccounts((prev) =>
        prev.map((acc) =>
          acc.id === account.id
            ? {
                ...acc,
                status: 'connected',
                isLoading: false,
                error: null,
                emailCount: msgs.length,
                newsletterCount: newsletters.length,
                lastSyncedAtIso: nowIso,
                lastSyncedLabel: `Today · ${timeLabel}`,
              }
            : acc
        )
      );

      return { messageCount: msgs.length, newsletterCount: newsletters.length };
    } catch (err) {
      const isAuthErr =
        err instanceof GmailAuthError ||
        (err instanceof Error && err.name === 'GmailAuthError');
      const errMsg =
        err instanceof Error
          ? err.message
          : 'Unable to sync emails for this Gmail account.';

      setGmailAccounts((prev) =>
        prev.map((acc) =>
          acc.id === account.id
            ? {
                ...acc,
                status: isAuthErr ? 'session_expired' : 'error',
                isLoading: false,
                error: errMsg,
              }
            : acc
        )
      );

      throw err;
    }
  };

  // Per-user storage scope for Hidden Features & Smart Expense Tracking
  const [userScope, setUserScope] = useState<string>('guest');
  const userScopeRef = useRef<string>('guest');
  userScopeRef.current = userScope;

  const [hiddenFeatureIds, setHiddenFeatureIds] = useState<string[]>(() =>
    loadHiddenFeaturesForUser('guest')
  );
  const [pinnedHomeMessageId, setPinnedHomeMessageId] = useState<string | null>(() =>
    loadPinnedHomeMessageIdForUser('guest')
  );
  const [smartExpenseState, setSmartExpenseState] = useState<SmartExpenseTrackingState>(() =>
    loadSmartExpenseStateForUser('guest')
  );
  const smartExpenseStateRef = useRef<SmartExpenseTrackingState>(smartExpenseState);
  smartExpenseStateRef.current = smartExpenseState;

  // Personalised Audio Digest state (per-user persistent preferences & playback queue)
  const [audioDigestPrefs, setAudioDigestPrefs] = useState<AudioDigestPreferences>(() =>
    loadAudioDigestPrefsForUser('guest')
  );
  const [audioPlayedIds, setAudioPlayedIds] = useState<string[]>(() =>
    loadAudioDigestPlayedIdsForUser('guest')
  );
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);
  const [digestStatus, setDigestStatus] = useState<AudioDigestStatus>('idle');
  const [digestQueue, setDigestQueue] = useState<AudioDigestItem[]>([]);
  const [digestIndex, setDigestIndex] = useState(0);
  const [digestSentenceIndex, setDigestSentenceIndex] = useState(0);
  const [digestReadingFull, setDigestReadingFull] = useState(false);
  const [digestPreparingAudio, setDigestPreparingAudio] = useState(false);
  const [digestError, setDigestError] = useState<string | null>(null);
  const [digestSkippedCount, setDigestSkippedCount] = useState(0);

  const digestCancelSpeechRef = useRef<(() => void) | null>(null);
  const digestStatusRef = useRef(digestStatus);
  const digestQueueRef = useRef(digestQueue);
  const digestIndexRef = useRef(digestIndex);
  const digestSentenceIndexRef = useRef(digestSentenceIndex);
  const digestReadingFullRef = useRef(digestReadingFull);
  const languageRef = useRef(language);
  const speechRateRef = useRef(speechRate);
  digestStatusRef.current = digestStatus;
  digestQueueRef.current = digestQueue;
  digestIndexRef.current = digestIndex;
  digestSentenceIndexRef.current = digestSentenceIndex;
  digestReadingFullRef.current = digestReadingFull;
  languageRef.current = language;
  speechRateRef.current = speechRate;

  const [notificationRuntimeStatus, setNotificationRuntimeStatus] =
    useState<AndroidNotificationRuntimeStatus>(() =>
      getAndroidNotificationRuntimeStatus()
    );

  const applyHiddenFeatures = (updater: (prev: string[]) => string[]) => {
    const scope = userScopeRef.current;
    setHiddenFeatureIds((prev) => {
      const next = Array.from(new Set(updater(prev)));
      saveHiddenFeaturesForUser(scope, next);
      return next;
    });
  };

  const applySmartExpenseState = (
    updater: (prev: SmartExpenseTrackingState) => SmartExpenseTrackingState
  ) => {
    const scope = userScopeRef.current;
    setSmartExpenseState((prev) => {
      const next = updater(prev);
      saveSmartExpenseStateForUser(scope, next);
      return next;
    });
  };

  const applyAudioDigestPrefs = (nextPrefs: AudioDigestPreferences) => {
    const scope = userScopeRef.current;
    setAudioDigestPrefs(nextPrefs);
    saveAudioDigestPrefsForUser(scope, nextPrefs);
  };

  const recordPlayedDigestItem = (itemId: string) => {
    if (!itemId || itemId.startsWith('empty:')) return;
    const scope = userScopeRef.current;
    setAudioPlayedIds((prev) => {
      if (prev.includes(itemId)) return prev;
      const next = [itemId, ...prev].slice(0, 500);
      saveAudioDigestPlayedIdsForUser(scope, next);
      return next;
    });
  };

  const stopAudioDigest = () => {
    digestCancelSpeechRef.current?.();
    digestCancelSpeechRef.current = null;
    stopDigestSpeech();
    setDigestStatus('idle');
    setDigestQueue([]);
    setDigestIndex(0);
    setDigestSentenceIndex(0);
    setDigestReadingFull(false);
    setDigestPreparingAudio(false);
    setDigestError(null);
    setDigestSkippedCount(0);
  };

  const playDigestAt = (
    itemIdx: number,
    sentenceIdx: number,
    fullMode: boolean,
    queueOverride?: AudioDigestItem[]
  ) => {
    const activeQueue = queueOverride ?? digestQueueRef.current;
    if (itemIdx < 0 || itemIdx >= activeQueue.length) {
      stopAudioDigest();
      showToast('Finished listening to your daily digest');
      return;
    }

    const item = activeQueue[itemIdx];
    const textToSpeak =
      fullMode && item.fullSpeechText ? item.fullSpeechText : item.summarySpeechText;
    const sentences = splitSpeechIntoSentences(textToSpeak);

    if (sentenceIdx >= sentences.length) {
      recordPlayedDigestItem(item.id);
      playDigestAt(itemIdx + 1, 0, false, activeQueue);
      return;
    }

    digestCancelSpeechRef.current?.();
    digestCancelSpeechRef.current = null;

    setDigestIndex(itemIdx);
    setDigestSentenceIndex(sentenceIdx);
    setDigestReadingFull(fullMode);
    setDigestStatus('playing');
    setDigestPreparingAudio(true);
    setDigestError(null);

    // Prefetch the next sentence (or the next item's opening sentence) for seamless playback
    if (sentenceIdx + 1 < sentences.length) {
      prefetchDigestSpeech(sentences[sentenceIdx + 1], languageRef.current);
    } else if (itemIdx + 1 < activeQueue.length) {
      const nextItem = activeQueue[itemIdx + 1];
      const nextSentences = splitSpeechIntoSentences(nextItem.summarySpeechText);
      if (nextSentences[0]) {
        prefetchDigestSpeech(nextSentences[0], languageRef.current);
      }
    }

    const cancelFn = speakDigestText({
      text: sentences[sentenceIdx],
      language: languageRef.current,
      speechRate: speechRateRef.current,
      onStart: () => {
        setDigestPreparingAudio(false);
      },
      onComplete: () => {
        setDigestPreparingAudio(false);
        if (sentenceIdx + 1 < sentences.length) {
          playDigestAt(itemIdx, sentenceIdx + 1, fullMode, activeQueue);
        } else {
          recordPlayedDigestItem(item.id);
          playDigestAt(itemIdx + 1, 0, false, activeQueue);
        }
      },
      onError: (reason) => {
        digestCancelSpeechRef.current = null;
        setDigestPreparingAudio(false);
        setDigestStatus('error');
        setDigestError(reason);
      },
    });
    digestCancelSpeechRef.current = cancelFn;
  };

  const ingestAndroidPaymentPayload = (payload: IncomingPaymentNotificationPayload) => {
    const runtime = getAndroidNotificationRuntimeStatus();
    if (!runtime.nativeBridgeAvailable || runtime.permissionStatus !== 'granted') {
      return;
    }
    const current = smartExpenseStateRef.current;
    if (current.trackingPaused || !current.consentAccepted) {
      return;
    }
    const parsed = parsePaymentNotification(payload);
    if (!parsed) return;
    if (!current.enabledApps[parsed.appId]) return;

    applySmartExpenseState((prev) => {
      if (prev.transactions.some((t) => t.fingerprint === parsed.fingerprint)) {
        return prev;
      }
      return {
        ...prev,
        transactions: [parsed, ...prev.transactions],
      };
    });
  };

  useEffect(() => {
    syncConnectedAppsToAndroidBridge(
      smartExpenseState.enabledApps,
      smartExpenseState.trackingPaused
    );
  }, [smartExpenseState.enabledApps, smartExpenseState.trackingPaused]);

  useEffect(() => {
    const refreshAndDrain = () => {
      const status = getAndroidNotificationRuntimeStatus();
      setNotificationRuntimeStatus(status);
      if (status.nativeBridgeAvailable && status.permissionStatus === 'granted') {
        const queued = drainQueuedAndroidPaymentNotifications();
        queued.forEach((item) => ingestAndroidPaymentPayload(item));
      }
    };

    const handleBridgeEvent = (event: Event) => {
      const customEvent = event as CustomEvent<IncomingPaymentNotificationPayload>;
      if (customEvent.detail) {
        ingestAndroidPaymentPayload(customEvent.detail);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshAndDrain();
      }
    };

    refreshAndDrain();
    window.addEventListener('focus', refreshAndDrain);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('vaanisetu:payment-notification', handleBridgeEvent);

    return () => {
      window.removeEventListener('focus', refreshAndDrain);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('vaanisetu:payment-notification', handleBridgeEvent);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const unsubscribeStandalone = subscribeStandaloneSpeechStart(() => {
      if (digestStatusRef.current === 'playing') {
        digestCancelSpeechRef.current = null;
        setDigestStatus('paused');
      }
    });

    const unsubscribeUser = subscribeAuthUser(({ uid, email }) => {
      const nextScope = getUserStorageScope(uid, email);
      if (nextScope !== userScopeRef.current) {
        userScopeRef.current = nextScope;
        setUserScope(nextScope);
        setHiddenFeatureIds(loadHiddenFeaturesForUser(nextScope));
        setPinnedHomeMessageId(loadPinnedHomeMessageIdForUser(nextScope));
        setSmartExpenseState(loadSmartExpenseStateForUser(nextScope));
        setAudioDigestPrefs(loadAudioDigestPrefsForUser(nextScope));
        setAudioPlayedIds(loadAudioDigestPlayedIdsForUser(nextScope));
        if (digestStatusRef.current !== 'idle') {
          stopAudioDigest();
        }
      }
    });

    const unsubscribe = initAuth(
      (user, token) => {
        const userEmail = user.email?.trim();
        if (!userEmail) return;
        setAccountAccessToken(user.uid, token);
        setGmailDemoSimulated(false);

        setGmailAccounts((prev) => {
          const exists = prev.some(
            (acc) =>
              acc.id === user.uid ||
              acc.email.toLowerCase() === userEmail.toLowerCase()
          );
          if (exists) {
            return prev.map((acc) =>
              acc.id === user.uid ||
              acc.email.toLowerCase() === userEmail.toLowerCase()
                ? {
                    ...acc,
                    id: user.uid,
                    email: userEmail,
                    displayName: user.displayName ?? acc.displayName,
                    slotName: DEFAULT_FIREBASE_APP_NAME,
                    status: 'connected',
                    error: null,
                  }
                : acc
            );
          }
          const nowIso = new Date().toISOString();
          return [
            ...prev,
            {
              id: user.uid,
              email: userEmail,
              displayName: user.displayName ?? undefined,
              slotName: DEFAULT_FIREBASE_APP_NAME,
              status: 'connected',
              isLoading: true,
              error: null,
              emailCount: 0,
              newsletterCount: 0,
              connectedAtIso: nowIso,
            },
          ];
        });

        void syncSingleGmailAccount({ id: user.uid, email: userEmail }, token).catch(
          () => {
            // Per-account error state handled in syncSingleGmailAccount
          }
        );
      },
      () => {
        setGmailAccounts((prev) =>
          prev.map((acc) => {
            if (
              acc.slotName === DEFAULT_FIREBASE_APP_NAME &&
              !getAccountAccessToken(acc.id)
            ) {
              return { ...acc, status: 'session_expired', isLoading: false };
            }
            return acc;
          })
        );
      }
    );
    return () => {
      unsubscribeStandalone();
      unsubscribeUser();
      unsubscribe();
      digestCancelSpeechRef.current?.();
      stopDigestSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    window.setTimeout(() => {
      setFeedbackToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  // Active messages combine live Gmail (if connected) + simulated incoming SMS + Demo SMS/Email
  const activeMessages = useMemo(() => {
    const demoFiltered = DEMO_MESSAGES.filter((m) => {
      if (m.channel === 'Demo SMS' && smsMode === 'disconnected') return false;
      return true;
    });
    const simFiltered = smsMode === 'disconnected' ? [] : simulatedSmsMessages;
    return [...liveGmailMessages, ...simFiltered, ...demoFiltered];
  }, [liveGmailMessages, simulatedSmsMessages, smsMode]);

  const pinnedHomeMessage = useMemo(() => {
    if (!pinnedHomeMessageId) return undefined;
    return activeMessages.find((m) => m.id === pinnedHomeMessageId);
  }, [activeMessages, pinnedHomeMessageId]);

  const applyPinnedHomeMessageId = (nextId: string | null) => {
    const scope = userScopeRef.current;
    setPinnedHomeMessageId(nextId);
    savePinnedHomeMessageIdForUser(scope, nextId);
  };

  const startPersonalisedAudioDigest = (overrideMode?: 'new_only' | 'all') => {
    if (audioDigestPrefs.selectedFeatureIds.length === 0) {
      setDigestQueue([]);
      setDigestSkippedCount(0);
      setDigestStatus('empty');
      showToast('Select at least one feature in My Daily Listening.');
      return;
    }

    const built = buildPersonalisedAudioDigest({
      preferences: audioDigestPrefs,
      playedIds: audioPlayedIds,
      language,
      messages: activeMessages,
      deadlines,
      conversations,
      customTrackers,
      watchAlerts,
      watchEvents,
      newsletters: combinedNewsletters,
      offers: combinedOffers,
      smsMode,
      smartExpenseState,
      overrideListeningMode: overrideMode,
    });

    if (built.items.length === 0) {
      digestCancelSpeechRef.current?.();
      stopDigestSpeech();
      setDigestQueue([]);
      setDigestSkippedCount(built.skippedPlayedCount);
      setDigestStatus('empty');
      return;
    }

    setDigestSkippedCount(built.skippedPlayedCount);
    setDigestQueue(built.items);
    playDigestAt(0, 0, false, built.items);
  };

  const handleHeaderSpeakerClick = () => {
    if (digestStatus === 'playing') {
      digestCancelSpeechRef.current?.();
      digestCancelSpeechRef.current = null;
      stopDigestSpeech();
      setDigestPreparingAudio(false);
      setDigestStatus('paused');
      return;
    }
    unlockAudioPlayback();
    if (digestStatus === 'paused') {
      playDigestAt(
        digestIndexRef.current,
        digestSentenceIndexRef.current,
        digestReadingFullRef.current
      );
      return;
    }
    startPersonalisedAudioDigest();
  };

  const pauseAudioDigest = () => {
    if (digestStatus !== 'playing') return;
    digestCancelSpeechRef.current?.();
    digestCancelSpeechRef.current = null;
    stopDigestSpeech();
    setDigestPreparingAudio(false);
    setDigestStatus('paused');
  };

  const resumeAudioDigest = () => {
    if (digestStatus !== 'paused') return;
    unlockAudioPlayback();
    playDigestAt(
      digestIndexRef.current,
      digestSentenceIndexRef.current,
      digestReadingFullRef.current
    );
  };

  const previousAudioDigestItem = () => {
    if (digestIndexRef.current <= 0) return;
    unlockAudioPlayback();
    playDigestAt(digestIndexRef.current - 1, 0, false);
  };

  const nextAudioDigestItem = () => {
    unlockAudioPlayback();
    const curr = digestQueueRef.current[digestIndexRef.current];
    if (curr) {
      recordPlayedDigestItem(curr.id);
    }
    playDigestAt(digestIndexRef.current + 1, 0, false);
  };

  const readFullCurrentDigestItem = () => {
    const curr = digestQueueRef.current[digestIndexRef.current];
    if (!curr || !curr.fullSpeechText) return;
    unlockAudioPlayback();
    playDigestAt(digestIndexRef.current, 0, true);
  };

  const currentEntry = navStack[navStack.length - 1] ?? { screen: 'home' };
  const currentScreen = currentEntry.screen;
  const canGoBack = navStack.length > 1;

  const pushScreen = (entry: NavEntry) => {
    stopSpeaking();
    setNavStack((prev) => {
      const top = prev[prev.length - 1];
      if (
        top &&
        top.screen === entry.screen &&
        top.messageId === entry.messageId &&
        top.conversationId === entry.conversationId &&
        top.trackerId === entry.trackerId &&
        top.newsletterId === entry.newsletterId &&
        top.offerId === entry.offerId
      ) {
        return prev;
      }
      return [...prev, entry];
    });
  };

  const switchMainTab = (screen: ScreenName) => {
    stopSpeaking();
    setNavStack([{ screen }]);
  };

  const goBack = () => {
    stopSpeaking();
    setNavStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ screen: 'home' }]));
  };

  const goHome = () => {
    stopSpeaking();
    setNavStack([{ screen: 'home' }]);
  };

  const openVoiceModal = (opts: {
    mode: 'voice' | 'type';
    initialQuestion?: string;
    focusedMessageId?: string;
    conversationId?: string;
  }) => {
    setVoiceMode(opts.mode);
    setVoiceInitialQuestion(opts.initialQuestion);
    setVoiceFocusedMessageId(opts.focusedMessageId);
    setVoiceActiveConversationId(opts.conversationId);
    setVoiceOpen(true);
  };

  const handleSaveAssistantTurn = (
    userText: string,
    res: AssistantResponse,
    focusedMsgId?: string
  ) => {
    const timeLabel = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const userTurnId = `u-${Date.now()}`;
    const botTurnId = `a-${Date.now() + 1}`;

    if (voiceActiveConversationId) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === voiceActiveConversationId
            ? {
                ...c,
                updatedAtLabel: `Today · ${timeLabel}`,
                turns: [
                  ...c.turns,
                  { id: userTurnId, role: 'user', text: userText, timestampLabel: timeLabel },
                  {
                    id: botTurnId,
                    role: 'assistant',
                    text: res.answer,
                    timestampLabel: timeLabel,
                    referencedMessageIds: res.referencedMessageIds,
                    safetyNote: res.safetyNote,
                    needsClarification: res.needsClarification,
                  },
                ],
              }
            : c
        )
      );
      return;
    }

    const newConvId = `conv-${Date.now()}`;
    setVoiceActiveConversationId(newConvId);
    const shortTitle =
      userText.length > 44 ? `${userText.slice(0, 44).trim()}...` : userText;

    const newSession: ConversationSession = {
      id: newConvId,
      title: shortTitle,
      language,
      updatedAtLabel: `Today · ${timeLabel}`,
      isDemo: false,
      contextMessageId: focusedMsgId,
      turns: [
        { id: userTurnId, role: 'user', text: userText, timestampLabel: timeLabel },
        {
          id: botTurnId,
          role: 'assistant',
          text: res.answer,
          timestampLabel: timeLabel,
          referencedMessageIds: res.referencedMessageIds,
          safetyNote: res.safetyNote,
          needsClarification: res.needsClarification,
        },
      ],
    };

    setConversations((prev) => [newSession, ...prev]);
  };

  const handleAppendConversationTurns = (
    conversationId: string,
    userText: string,
    res: AssistantResponse
  ) => {
    const timeLabel = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              updatedAtLabel: `Today · ${timeLabel}`,
              turns: [
                ...c.turns,
                {
                  id: `u-${Date.now()}`,
                  role: 'user',
                  text: userText,
                  timestampLabel: timeLabel,
                },
                {
                  id: `a-${Date.now() + 1}`,
                  role: 'assistant',
                  text: res.answer,
                  timestampLabel: timeLabel,
                  referencedMessageIds: res.referencedMessageIds,
                  safetyNote: res.safetyNote,
                  needsClarification: res.needsClarification,
                },
              ],
            }
          : c
      )
    );
  };

  const handleToggleDeadlineComplete = (taskId: string) => {
    setDeadlines((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextCompleted = !t.completed;
        showToast(
          nextCompleted ? `Marked "${t.title}" completed` : `Reopened "${t.title}"`
        );
        return {
          ...t,
          completed: nextCompleted,
          completedAtLabel: nextCompleted ? 'Marked completed just now' : undefined,
        };
      })
    );
  };

  const handleConnectNewGmail = async () => {
    setAddingGmailAccount(true);
    setAddGmailError(null);
    try {
      const res = await connectGmailAccountOAuth();
      setGmailDemoSimulated(false);

      const existingByEmail = gmailAccountsRef.current.find(
        (acc) =>
          acc.id === res.accountId ||
          acc.email.toLowerCase() === res.email.toLowerCase()
      );

      if (
        existingByEmail &&
        existingByEmail.slotName !== res.slotName &&
        existingByEmail.slotName !== DEFAULT_FIREBASE_APP_NAME
      ) {
        await disconnectGmailAccountAuth(existingByEmail.slotName, existingByEmail.id);
      }

      const targetId = existingByEmail ? existingByEmail.id : res.accountId;
      setAccountAccessToken(targetId, res.accessToken);

      const nowIso = new Date().toISOString();
      setGmailAccounts((prev) => {
        if (existingByEmail) {
          return prev.map((acc) =>
            acc.id === existingByEmail.id
              ? {
                  ...acc,
                  email: res.email,
                  displayName: res.displayName ?? acc.displayName,
                  slotName: res.slotName,
                  status: 'connected',
                  isLoading: true,
                  error: null,
                }
              : acc
          );
        }
        return [
          ...prev,
          {
            id: targetId,
            email: res.email,
            displayName: res.displayName,
            slotName: res.slotName,
            status: 'connected',
            isLoading: true,
            error: null,
            emailCount: 0,
            newsletterCount: 0,
            connectedAtIso: nowIso,
          },
        ];
      });

      const synced = await syncSingleGmailAccount(
        { id: targetId, email: res.email },
        res.accessToken
      );
      showToast(`${res.email} connected (${synced.messageCount} emails loaded)`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.';
      setAddGmailError(msg);
    } finally {
      setAddingGmailAccount(false);
    }
  };

  const handleReconnectGmailAccount = async (accountId: string) => {
    const target = gmailAccountsRef.current.find((a) => a.id === accountId);
    if (!target) return;

    setGmailAccounts((prev) =>
      prev.map((acc) =>
        acc.id === accountId ? { ...acc, isLoading: true, error: null } : acc
      )
    );

    try {
      const res = await connectGmailAccountOAuth({
        slotName: target.slotName,
        loginHint: target.email,
      });
      setAccountAccessToken(target.id, res.accessToken);
      const synced = await syncSingleGmailAccount(
        { id: target.id, email: res.email },
        res.accessToken
      );
      showToast(`${res.email} reconnected (${synced.messageCount} emails loaded)`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not reconnect this Gmail account.';
      setGmailAccounts((prev) =>
        prev.map((acc) =>
          acc.id === accountId ? { ...acc, isLoading: false, error: msg } : acc
        )
      );
    }
  };

  const handleRefreshGmailAccount = async (accountId: string) => {
    const target = gmailAccountsRef.current.find((a) => a.id === accountId);
    if (!target) return;

    const token = getAccountAccessToken(accountId);
    if (!token) {
      await handleReconnectGmailAccount(accountId);
      return;
    }

    try {
      const synced = await syncSingleGmailAccount(
        { id: target.id, email: target.email },
        token
      );
      showToast(`Refreshed ${synced.messageCount} emails for ${target.email}`);
    } catch {
      // Error state and status updated on this account only
    }
  };

  const handleRefreshAllGmailAccounts = async () => {
    const accounts = gmailAccountsRef.current;
    if (accounts.length === 0) return;

    let refreshedCount = 0;
    let expiredCount = 0;

    await Promise.allSettled(
      accounts.map(async (acc) => {
        const token = getAccountAccessToken(acc.id);
        if (!token) {
          expiredCount += 1;
          setGmailAccounts((prev) =>
            prev.map((item) =>
              item.id === acc.id
                ? {
                    ...item,
                    status: 'session_expired',
                    isLoading: false,
                    error: 'Session expired. Tap Reconnect to sync this account.',
                  }
                : item
            )
          );
          return;
        }
        await syncSingleGmailAccount({ id: acc.id, email: acc.email }, token);
        refreshedCount += 1;
      })
    );

    if (refreshedCount > 0 && expiredCount === 0) {
      showToast(
        `Refreshed ${refreshedCount} Gmail account${refreshedCount > 1 ? 's' : ''}`
      );
    } else if (refreshedCount > 0 && expiredCount > 0) {
      showToast(
        `Refreshed ${refreshedCount} account(s). ${expiredCount} need reconnect.`
      );
    } else if (expiredCount > 0) {
      showToast('Sessions expired after reload. Tap Reconnect on an account.');
    }
  };

  const handleDisconnectGmailAccount = async (accountId: string) => {
    const target = gmailAccountsRef.current.find((a) => a.id === accountId);
    if (!target) return;

    await disconnectGmailAccountAuth(target.slotName, target.id);

    setGmailAccounts((prev) => prev.filter((acc) => acc.id !== accountId));
    setLiveGmailMessagesByAccount((prev) => {
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
    setLiveNewslettersByAccount((prev) => {
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
    setNewsletterDateResults((prev) =>
      prev ? prev.filter((item) => item.sourceAccountId !== accountId) : null
    );
    setAddGmailError(null);
    showToast(`Disconnected ${target.email}`);
  };

  const handleRefreshNewsletters = async () => {
    const accounts = gmailAccountsRef.current;
    if (accounts.length === 0) return;

    const accountsWithTokens = accounts
      .map((acc) => ({ acc, token: getAccountAccessToken(acc.id) }))
      .filter((pair): pair is { acc: ConnectedGmailAccount; token: string } =>
        Boolean(pair.token)
      );

    if (accountsWithTokens.length === 0) {
      setNewslettersError(
        'Gmail sessions need reconnection in Connected Accounts to refresh live newsletters.'
      );
      return;
    }

    setNewslettersLoading(true);
    setNewslettersError(null);
    try {
      const settled = await Promise.allSettled(
        accountsWithTokens.map(async ({ acc, token }) => {
          const items = await fetchLiveGmailNewsletters(token, {
            sourceAccount: { id: acc.id, email: acc.email },
          });
          setLiveNewslettersByAccount((prev) => ({
            ...prev,
            [acc.id]: items,
          }));
          return items.length;
        })
      );
      const failures = settled.filter((r) => r.status === 'rejected');
      if (failures.length === settled.length) {
        const firstErr = failures[0] as PromiseRejectedResult;
        setNewslettersError(
          firstErr.reason instanceof Error
            ? firstErr.reason.message
            : 'Could not refresh newsletters from Gmail.'
        );
      } else {
        showToast('Newsletters refreshed');
      }
    } finally {
      setNewslettersLoading(false);
    }
  };

  const handleSearchNewslettersByDate = async (dateKey: string) => {
    setNewsletterDatePreset('custom');
    setNewsletterDateFilter(dateKey);
    const localMatches = combinedNewsletters.filter((n) => n.dateKey === dateKey);
    const accountsWithTokens = gmailAccountsRef.current
      .map((acc) => ({ acc, token: getAccountAccessToken(acc.id) }))
      .filter((pair): pair is { acc: ConnectedGmailAccount; token: string } =>
        Boolean(pair.token)
      );

    if (accountsWithTokens.length === 0) {
      setNewsletterDateResults(localMatches);
      return;
    }

    setNewsletterDateSearchLoading(true);
    setNewslettersError(null);
    try {
      const settled = await Promise.allSettled(
        accountsWithTokens.map(({ acc, token }) =>
          fetchLiveGmailNewsletters(token, {
            date: dateKey,
            sourceAccount: { id: acc.id, email: acc.email },
          })
        )
      );
      const liveItems: NewsletterItem[] = [];
      const seenIds = new Set<string>();
      for (const res of settled) {
        if (res.status === 'fulfilled') {
          for (const item of res.value) {
            if (!seenIds.has(item.id)) {
              seenIds.add(item.id);
              liveItems.push(item);
            }
          }
        }
      }
      const demoMatches = demoNewsletters.filter((n) => n.dateKey === dateKey);
      setNewsletterDateResults([...liveItems, ...demoMatches]);
    } catch (err) {
      setNewslettersError(
        err instanceof Error ? err.message : 'Unable to search newsletters by date.'
      );
      setNewsletterDateResults(localMatches);
    } finally {
      setNewsletterDateSearchLoading(false);
    }
  };

  const copy = getUiCopy(language);
  const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === language);

  const getScreenTitle = (): string => {
    switch (currentScreen) {
      case 'home':
        return 'VaaniSetu';
      case 'messages':
        return copy.myMessages;
      case 'message-detail':
        return 'Message Details';
      case 'updates':
        return copy.importantUpdates;
      case 'deadlines':
        return copy.deadlines;
      case 'history':
        return 'Conversation History';
      case 'conversation-detail':
        return 'Conversation';
      case 'languages':
        return 'Language Settings';
      case 'accounts':
        return 'Connected Accounts';
      case 'money-summary':
        return copy.moneySummary;
      case 'custom-space':
        return copy.customSpace;
      case 'message-watch':
        return copy.messageWatch;
      case 'family-connect':
        return 'Family Connect';
      case 'newsletter-reader':
        return 'Newsletter Padhein';
      case 'newsletter-detail':
        return 'Read Newsletter';
      case 'offerbox':
        return 'OfferBox (Offers Padhein)';
      case 'offerbox-detail':
        return 'Offer Details';
      case 'hidden-features':
        return 'Hidden Features';
      default:
        return 'VaaniSetu';
    }
  };

  const selectedMessage = currentEntry.messageId
    ? activeMessages.find((m) => m.id === currentEntry.messageId) ??
      DEMO_MESSAGES.find((m) => m.id === currentEntry.messageId)
    : undefined;

  const selectedNewsletter = currentEntry.newsletterId
    ? (combinedNewsletters.find((n) => n.id === currentEntry.newsletterId) ??
      newsletterDateResults?.find((n) => n.id === currentEntry.newsletterId))
    : undefined;

  const selectedOffer = currentEntry.offerId
    ? combinedOffers.find((o) => o.id === currentEntry.offerId)
    : undefined;

  const selectedConversation = currentEntry.conversationId
    ? conversations.find((c) => c.id === currentEntry.conversationId)
    : undefined;

  const voiceFocusedMessage = voiceFocusedMessageId
    ? activeMessages.find((m) => m.id === voiceFocusedMessageId)
    : undefined;

  const voiceExistingHistory = voiceActiveConversationId
    ? conversations.find((c) => c.id === voiceActiveConversationId)?.turns
    : undefined;

  const bottomNavItems: Array<{
    id: ScreenName;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'home', label: copy.home, icon: <Home className="w-5 h-5" /> },
    {
      id: 'messages',
      label: copy.messages,
      icon: <MessageSquareText className="w-5 h-5" />,
    },
    { id: 'updates', label: copy.updates, icon: <AlertCircle className="w-5 h-5" /> },
    { id: 'deadlines', label: 'Deadlines', icon: <CalendarClock className="w-5 h-5" /> },
    { id: 'history', label: copy.history, icon: <History className="w-5 h-5" /> },
  ];

  const isNavTabActive = (tabId: ScreenName) => {
    if (currentScreen === tabId) return true;
    if (tabId === 'messages' && currentScreen === 'message-detail') {
      const prev = navStack[navStack.length - 2];
      return !prev || prev.screen === 'messages';
    }
    if (tabId === 'updates' && currentScreen === 'message-detail') {
      const prev = navStack[navStack.length - 2];
      return prev?.screen === 'updates';
    }
    if (tabId === 'deadlines' && currentScreen === 'message-detail') {
      const prev = navStack[navStack.length - 2];
      return prev?.screen === 'deadlines';
    }
    if (tabId === 'history' && currentScreen === 'conversation-detail') return true;
    return false;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row overflow-x-hidden">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 p-4 justify-between z-30">
        <div className="space-y-6">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={goHome}
            className="flex items-center gap-3 px-2 py-1 text-left"
          >
            <div className="w-10 h-10 rounded-2xl bg-teal-700 text-white flex items-center justify-center font-extrabold text-lg shrink-0">
              V
            </div>
            <div>
              <span className="text-xl font-extrabold tracking-tight text-slate-900 block">
                VaaniSetu
              </span>
              <span className="text-xs text-slate-500 block">Voice Assistant</span>
            </div>
          </button>

          {/* Primary Voice Action */}
          <button
            type="button"
            onClick={() => openVoiceModal({ mode: 'voice' })}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <Mic className="w-4 h-4" />
            <span>{copy.tapToSpeak}</span>
          </button>

          {/* Primary Nav */}
          <nav className="space-y-1" aria-label="Main navigation">
            {bottomNavItems.map((item) => {
              const active = isNavTabActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchMainTab(item.id)}
                  className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-teal-50 text-teal-900'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className={active ? 'text-teal-700' : 'text-slate-500'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Settings & Accounts Footer Links */}
        <div className="space-y-1 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => pushScreen({ screen: 'languages' })}
            className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
              currentScreen === 'languages'
                ? 'bg-teal-50 text-teal-900'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Globe className="w-4 h-4 text-slate-500" />
            <span className="truncate">
              {langMeta?.nativeName.split('·')[0].trim() ?? 'Language'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => pushScreen({ screen: 'accounts' })}
            className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
              currentScreen === 'accounts'
                ? 'bg-teal-50 text-teal-900'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Link2 className="w-4 h-4 text-slate-500" />
            <span>Connected Accounts</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 md:pl-64 flex flex-col min-h-screen">
        {/* Compact Sticky Top App Bar (48px on mobile to honor 15% sticky cap) */}
        <header className="sticky top-0 z-30 h-12 md:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-[44px]">
            {canGoBack ||
            currentScreen === 'messages' ||
            currentScreen === 'updates' ||
            currentScreen === 'deadlines' ? (
              <button
                type="button"
                onClick={goBack}
                className="min-h-[44px] min-w-[44px] px-2 -ml-1 rounded-xl hover:bg-slate-100 text-slate-800 flex items-center gap-1.5 text-sm font-semibold"
                aria-label="Go back"
              >
                <ArrowLeft className="w-5 h-5" />
                <span className="hidden sm:inline">{copy.back}</span>
              </button>
            ) : (
              <div className="md:hidden w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center font-extrabold text-sm">
                V
              </div>
            )}
          </div>

          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
            {getScreenTitle()}
          </h1>

          <div className="flex items-center gap-1.5 min-w-[44px] justify-end">
            {currentScreen !== 'home' ? (
              <button
                type="button"
                onClick={goHome}
                className="min-h-[44px] min-w-[44px] px-2 rounded-xl hover:bg-slate-100 text-slate-700 flex items-center justify-center gap-1.5 text-sm font-semibold"
                aria-label="Return home"
                title="Home"
              >
                <Home className="w-5 h-5" />
                <span className="hidden sm:inline">Home</span>
              </button>
            ) : (
              <>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleHeaderSpeakerClick}
                    className={`w-11 h-11 rounded-full border flex flex-col items-center justify-center shrink-0 transition-colors ${
                      digestStatus === 'playing'
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : digestStatus === 'paused'
                          ? 'bg-teal-100 border-teal-400 text-teal-900'
                          : 'bg-teal-50 hover:bg-teal-100 border-teal-200 text-teal-800'
                    }`}
                    aria-label={
                      digestStatus === 'playing'
                        ? 'Pause daily audio digest'
                        : digestStatus === 'paused'
                          ? 'Resume daily audio digest'
                          : 'Listen to daily digest'
                    }
                    title={
                      digestStatus === 'playing'
                        ? 'Pause Daily Listening'
                        : digestStatus === 'paused'
                          ? 'Resume Daily Listening'
                          : 'Listen to My Daily Digest'
                    }
                  >
                    {digestStatus === 'playing' ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span className="text-[9px] font-bold leading-none mt-0.5">
                      {digestStatus === 'playing'
                        ? 'Pause'
                        : digestStatus === 'paused'
                          ? 'Resume'
                          : 'Listen'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAudioSettingsOpen(true)}
                    className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0 transition-colors"
                    aria-label="My Daily Listening preferences"
                    title="My Daily Listening"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => pushScreen({ screen: 'hidden-features' })}
                  className="relative w-11 h-11 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 flex flex-col items-center justify-center shrink-0 transition-colors"
                  aria-label={`Hidden features (${hiddenFeatureIds.length})`}
                  title="Hidden Features"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span className="text-[9px] font-bold leading-none mt-0.5">
                    Hidden
                  </span>
                  {hiddenFeatureIds.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-700 text-white text-[10px] font-bold flex items-center justify-center">
                      {hiddenFeatureIds.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => pushScreen({ screen: 'accounts' })}
                  className="md:hidden min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 text-slate-700 flex items-center justify-center"
                  aria-label="Connected Accounts"
                >
                  <Link2 className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
        </header>

        {/* Scrollable Content */}
        <main
          className={`flex-1 min-w-0 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 ${
            digestStatus !== 'idle' ? 'pb-44 md:pb-32' : 'pb-24 md:pb-10'
          }`}
        >
          {currentScreen === 'home' && (
            <HomeScreen
              language={language}
              messages={activeMessages}
              deadlines={deadlines}
              customTrackers={customTrackers}
              hiddenFeatureIds={hiddenFeatureIds}
              watchActiveCount={watchAlerts.filter((a) => a.status === 'active').length}
              watchReceivedCount={
                watchAlerts.filter((a) => a.matchedMessageIds.length > 0).length
              }
              gmailMode={gmailMode}
              connectedGmailEmails={connectedGmailEmails}
              smsMode={smsMode}
              pinnedMessage={pinnedHomeMessage}
              onStartVoice={() => openVoiceModal({ mode: 'voice' })}
              onStartTyping={() => openVoiceModal({ mode: 'type' })}
              onRunExampleQuestion={(q) =>
                openVoiceModal({ mode: 'voice', initialQuestion: q })
              }
              onOpenCustomTracker={(trackerId) =>
                pushScreen({ screen: 'custom-space', trackerId })
              }
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
              onDismissPinnedMessage={() => {
                applyPinnedHomeMessageId(null);
                showToast('Dismissed from homepage. Message remains in Mere Messages.');
              }}
              onHideFeature={(featureId) => {
                applyHiddenFeatures((prev) =>
                  prev.includes(featureId) ? prev : [...prev, featureId]
                );
                showToast('Hidden from homepage. Manage anytime in Hidden.');
              }}
              onNavigate={(target) => {
                pushScreen({ screen: target });
              }}
            />
          )}

          {currentScreen === 'messages' && (
            <MessagesScreen
              messages={activeMessages}
              selectedCategory={messageCategory}
              onSelectCategory={setMessageCategory}
              language={language}
              speechRate={speechRate}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
            />
          )}

          {currentScreen === 'message-detail' && selectedMessage && (
            <MessageDetailScreen
              message={selectedMessage}
              language={language}
              speechRate={speechRate}
              isShownOnHomepage={pinnedHomeMessageId === selectedMessage.id}
              onToggleShowOnHomepage={(messageId) => {
                if (pinnedHomeMessageId === messageId) {
                  applyPinnedHomeMessageId(null);
                  showToast('Removed from homepage. Message stays in Mere Messages.');
                } else {
                  applyPinnedHomeMessageId(messageId);
                  showToast('Shown on homepage for quick access');
                }
              }}
              onAskFollowUp={(msg) =>
                openVoiceModal({ mode: 'voice', focusedMessageId: msg.id })
              }
              onOpenDeadlines={() => switchMainTab('deadlines')}
            />
          )}

          {currentScreen === 'updates' && (
            <UpdatesScreen
              messages={activeMessages}
              language={language}
              speechRate={speechRate}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
              onAskFollowUp={(msg) =>
                openVoiceModal({ mode: 'voice', focusedMessageId: msg.id })
              }
            />
          )}

          {currentScreen === 'deadlines' && (
            <DeadlinesScreen
              deadlines={deadlines}
              filter={deadlineFilter}
              onChangeFilter={setDeadlineFilter}
              language={language}
              speechRate={speechRate}
              onToggleComplete={handleToggleDeadlineComplete}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
            />
          )}

          {currentScreen === 'history' && (
            <HistoryScreen
              conversations={conversations}
              onOpenConversation={(conversationId) =>
                pushScreen({ screen: 'conversation-detail', conversationId })
              }
              onStartNewQuestion={() => openVoiceModal({ mode: 'voice' })}
            />
          )}

          {currentScreen === 'conversation-detail' && selectedConversation && (
            <ConversationDetailScreen
              conversation={selectedConversation}
              language={language}
              speechRate={speechRate}
              messages={activeMessages}
              deadlines={deadlines}
              watchAlerts={watchAlerts}
              watchEvents={watchEvents}
              onContinueByVoice={(conv) =>
                openVoiceModal({
                  mode: 'voice',
                  conversationId: conv.id,
                  focusedMessageId: conv.contextMessageId,
                })
              }
              onAppendTurns={handleAppendConversationTurns}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
            />
          )}

          {currentScreen === 'languages' && (
            <LanguageSettingsScreen
              language={language}
              speechRate={speechRate}
              autoSpeak={autoSpeak}
              onSelectLanguage={(lang) => {
                setLanguage(lang);
                showToast('Language updated');
              }}
              onChangeSpeechRate={(rate) => setSpeechRate(normalizeSpeechRate(rate))}
              onToggleAutoSpeak={() => setAutoSpeak((v) => !v)}
            />
          )}

          {currentScreen === 'accounts' && (
            <ConnectedAccountsScreen
              gmailMode={gmailMode}
              gmailAccounts={gmailAccounts}
              addingGmailAccount={addingGmailAccount}
              addGmailError={addGmailError}
              smsMode={smsMode}
              onConnectNewGmail={handleConnectNewGmail}
              onRefreshGmailAccount={handleRefreshGmailAccount}
              onRefreshAllGmailAccounts={handleRefreshAllGmailAccounts}
              onReconnectGmailAccount={handleReconnectGmailAccount}
              onDisconnectGmailAccount={handleDisconnectGmailAccount}
              onSimulateGmailDemo={() => {
                setGmailDemoSimulated(true);
                showToast('Demo Gmail simulation enabled');
              }}
              onDisconnectDemoGmail={() => {
                setGmailDemoSimulated(false);
                showToast('Demo Gmail simulation disabled');
              }}
              onToggleSmsDemo={() => {
                setSmsMode((prev) => {
                  const next =
                    prev === 'demo_simulated' ? 'disconnected' : 'demo_simulated';
                  showToast(
                    next === 'demo_simulated'
                      ? 'Demo SMS simulation connected'
                      : 'Demo SMS disconnected'
                  );
                  return next;
                });
              }}
            />
          )}

          {currentScreen === 'money-summary' && (
            <MoneySummaryScreen
              messages={activeMessages}
              smsMode={smsMode}
              language={language}
              speechRate={speechRate}
              smartExpenseState={smartExpenseState}
              notificationRuntimeStatus={notificationRuntimeStatus}
              onTogglePaymentApp={(appId: PaymentAppId) => {
                applySmartExpenseState((prev) => ({
                  ...prev,
                  enabledApps: {
                    ...prev.enabledApps,
                    [appId]: !prev.enabledApps[appId],
                  },
                }));
              }}
              onAcceptPaymentConsent={(accepted: boolean) => {
                applySmartExpenseState((prev) => ({
                  ...prev,
                  consentAccepted: accepted,
                }));
              }}
              onToggleTrackingPause={() => {
                applySmartExpenseState((prev) => {
                  const nextPaused = !prev.trackingPaused;
                  showToast(
                    nextPaused
                      ? 'Automatic payment tracking paused'
                      : 'Automatic payment tracking resumed'
                  );
                  return {
                    ...prev,
                    trackingPaused: nextPaused,
                  };
                });
              }}
              onOpenAndroidNotificationSettings={() => {
                const opened = openAndroidNotificationSettings();
                if (!opened) {
                  showToast(
                    'Android Notification Access is only available inside the VaaniSetu Android app.'
                  );
                }
              }}
              onRefreshNotificationPermission={() => {
                const status = getAndroidNotificationRuntimeStatus();
                setNotificationRuntimeStatus(status);
                if (status.nativeBridgeAvailable && status.permissionStatus === 'granted') {
                  const queued = drainQueuedAndroidPaymentNotifications();
                  queued.forEach((item) => ingestAndroidPaymentPayload(item));
                  showToast('Android Notification Access verified');
                } else {
                  showToast('Permission not granted yet');
                }
              }}
              onUpdateNotificationTransaction={(updatedTx: DetectedNotificationTransaction) => {
                applySmartExpenseState((prev) => ({
                  ...prev,
                  transactions: prev.transactions.map((t) =>
                    t.id === updatedTx.id ? updatedTx : t
                  ),
                }));
                showToast('Transaction updated');
              }}
              onDeleteNotificationTransaction={(txId: string) => {
                applySmartExpenseState((prev) => ({
                  ...prev,
                  transactions: prev.transactions.filter((t) => t.id !== txId),
                }));
                showToast('Transaction deleted');
              }}
              onClearNotificationTransactions={() => {
                applySmartExpenseState((prev) => ({
                  ...prev,
                  transactions: [],
                }));
                showToast('All detected notification records deleted');
              }}
              onRunSampleNotification={(payload) => {
                const combinedText = `${payload.title} ${payload.body}`;
                if (
                  /\b(otp|one[\s-]?time[\s-]?password|upi\s*pin|mpin|atm\s*pin|cvv|password|passcode|verification\s*code|secret\s*code)\b/i.test(
                    combinedText
                  )
                ) {
                  return {
                    added: false,
                    reason:
                      'Ignored for your privacy (OTPs, UPI PINs, and passwords are never read).',
                  };
                }
                const parsed = parsePaymentNotification(
                  {
                    id: `sample-${Date.now()}`,
                    appId: payload.appId,
                    title: payload.title,
                    body: payload.body,
                    postedAtMs: Date.now(),
                  },
                  { isSampleTest: true }
                );
                if (!parsed) {
                  return {
                    added: false,
                    reason:
                      'Could not detect a payment amount or transaction direction in this alert.',
                  };
                }
                if (
                  smartExpenseStateRef.current.transactions.some(
                    (t) => t.fingerprint === parsed.fingerprint
                  )
                ) {
                  return {
                    added: false,
                    reason: 'Duplicate transaction already recorded.',
                  };
                }
                applySmartExpenseState((prev) => ({
                  ...prev,
                  transactions: [parsed, ...prev.transactions],
                }));
                showToast('Sample payment notification parsed');
                return { added: true };
              }}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
              onOpenAccounts={() => pushScreen({ screen: 'accounts' })}
            />
          )}

          {currentScreen === 'custom-space' && (
            <CustomSpaceScreen
              trackers={customTrackers}
              initialTrackerId={currentEntry.trackerId}
              messages={activeMessages}
              deadlines={deadlines}
              smsMode={smsMode}
              language={language}
              speechRate={speechRate}
              onSaveTracker={(tracker) => {
                setCustomTrackers((prev) => {
                  const exists = prev.some((t) => t.id === tracker.id);
                  const next = exists
                    ? prev.map((t) => (t.id === tracker.id ? tracker : t))
                    : [tracker, ...prev];
                  return next;
                });
                showToast(`Saved "${tracker.name}"`);
              }}
              onDeleteTracker={(trackerId) => {
                setCustomTrackers((prev) => prev.filter((t) => t.id !== trackerId));
                applyHiddenFeatures((prev) =>
                  prev.filter((id) => id !== `custom:${trackerId}`)
                );
                if (audioDigestPrefs.selectedFeatureIds.includes(`custom:${trackerId}`)) {
                  applyAudioDigestPrefs({
                    ...audioDigestPrefs,
                    selectedFeatureIds: audioDigestPrefs.selectedFeatureIds.filter(
                      (id) => id !== `custom:${trackerId}`
                    ),
                  });
                }
                showToast('Section deleted');
              }}
              isTrackerHidden={(trackerId) =>
                hiddenFeatureIds.includes(`custom:${trackerId}`)
              }
              onToggleHideTracker={(trackerId) => {
                const featureKey = `custom:${trackerId}`;
                const currentlyHidden = hiddenFeatureIds.includes(featureKey);
                applyHiddenFeatures((prev) =>
                  currentlyHidden
                    ? prev.filter((id) => id !== featureKey)
                    : [...prev, featureKey]
                );
                showToast(
                  currentlyHidden
                    ? 'Shown on homepage'
                    : 'Hidden from homepage. Manage anytime in Hidden.'
                );
              }}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
              onOpenDeadlines={() => pushScreen({ screen: 'deadlines' })}
            />
          )}

          {currentScreen === 'message-watch' && (
            <MessageWatchScreen
              alerts={watchAlerts}
              events={watchEvents}
              prefs={watchPrefs}
              messages={activeMessages}
              language={language}
              onSaveAlert={(alert) => {
                setWatchAlerts((prev) => {
                  const exists = prev.some((a) => a.id === alert.id);
                  return exists
                    ? prev.map((a) => (a.id === alert.id ? alert : a))
                    : [alert, ...prev];
                });
                showToast(`Alert "${alert.alertName}" saved`);
              }}
              onDeleteAlert={(alertId) => {
                setWatchAlerts((prev) => prev.filter((a) => a.id !== alertId));
                showToast('Message alert deleted');
              }}
              onTogglePauseAlert={(alertId) => {
                setWatchAlerts((prev) =>
                  prev.map((a) =>
                    a.id === alertId
                      ? { ...a, status: a.status === 'active' ? 'paused' : 'active' }
                      : a
                  )
                );
              }}
              onToggleKeepMonitoring={(alertId) => {
                setWatchAlerts((prev) =>
                  prev.map((a) =>
                    a.id === alertId
                      ? {
                          ...a,
                          keepMonitoring: !a.keepMonitoring,
                          status: !a.keepMonitoring && a.status === 'received' ? 'active' : a.status,
                        }
                      : a
                  )
                );
              }}
              onSavePreferences={(nextPrefs) => {
                setWatchPrefs(nextPrefs);
                showToast('Notification preferences saved');
              }}
              onSimulateIncomingMessage={(payload) => {
                const nowTime = new Date().toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const newMsgId = `sim-sms-${Date.now()}`;
                const newMsg: VaaniMessage = {
                  id: newMsgId,
                  category: payload.category,
                  sender: payload.sender,
                  channel: 'Demo SMS',
                  dateLabel: `Today · ${nowTime}`,
                  isToday: true,
                  importance: payload.importance,
                  isDemo: true,
                  title: payload.title,
                  originalText: payload.body,
                  simpleExplanation: {
                    hinglish: payload.simpleHinglish || payload.body,
                    hi: payload.simpleHi || payload.body,
                    en: payload.simpleEn || payload.body,
                  },
                  unread: true,
                };

                const extractedDeadline = extractDeadlineFromIncomingMessage(newMsg);
                if (extractedDeadline) {
                  newMsg.linkedDeadlineId = extractedDeadline.id;
                  setDeadlines((prev) => [extractedDeadline, ...prev]);
                }

                setSimulatedSmsMessages((prev) => [newMsg, ...prev]);
                processIncomingWatchMatches([newMsg]);
                showToast(`Incoming SMS simulated: ${payload.title}`);
              }}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
            />
          )}

          {currentScreen === 'family-connect' && (
            <FamilyConnectScreen
              onNotifyComingSoon={() =>
                showToast('This feature is currently under development. Stay tuned!')
              }
            />
          )}

          {currentScreen === 'newsletter-reader' && (
            <NewsletterScreen
              gmailMode={gmailMode}
              connectedGmailEmails={connectedGmailEmails}
              newsletters={combinedNewsletters}
              newslettersLoading={newslettersLoading}
              newslettersError={newslettersError}
              activeDateFilter={newsletterDatePreset}
              customDateKey={newsletterDateFilter}
              customDateSearchResults={newsletterDateResults}
              customDateSearchLoading={newsletterDateSearchLoading}
              onSelectPresetFilter={(preset) => {
                setNewsletterDatePreset(preset);
                setNewsletterDateFilter('');
                setNewsletterDateResults(null);
              }}
              onSearchCalendarDate={handleSearchNewslettersByDate}
              onClearDateFilter={() => {
                setNewsletterDatePreset('all');
                setNewsletterDateFilter('');
                setNewsletterDateResults(null);
              }}
              onRefreshLiveNewsletters={handleRefreshNewsletters}
              onOpenNewsletter={(newsletterId) =>
                pushScreen({ screen: 'newsletter-detail', newsletterId })
              }
            />
          )}

          {currentScreen === 'newsletter-detail' && selectedNewsletter && (
            <NewsletterDetailScreen
              newsletter={selectedNewsletter}
              onBack={goBack}
              defaultLanguage={language}
              defaultSpeechRate={speechRate}
            />
          )}

          {currentScreen === 'offerbox' && (
            <OfferBoxScreen
              gmailMode={gmailMode}
              connectedGmailEmails={connectedGmailEmails}
              offers={combinedOffers}
              selectedCategory={offerCategory}
              selectedDateFilter={offerDateFilter}
              onSelectCategory={setOfferCategory}
              onSelectDateFilter={setOfferDateFilter}
              onOpenOffer={(offerId) =>
                pushScreen({ screen: 'offerbox-detail', offerId })
              }
            />
          )}

          {currentScreen === 'offerbox-detail' && selectedOffer && (
            <OfferBoxDetailScreen offer={selectedOffer} onBack={goBack} />
          )}

          {currentScreen === 'hidden-features' && (
            <HiddenFeaturesScreen
              language={language}
              hiddenFeatureIds={hiddenFeatureIds}
              customTrackers={customTrackers}
              onUnhideFeature={(featureId) => {
                applyHiddenFeatures((prev) => prev.filter((id) => id !== featureId));
                showToast('Restored to homepage');
              }}
              onReturnHome={goHome}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar (56px height) */}
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center"
          aria-label="Mobile bottom navigation"
        >
          {bottomNavItems.map((item) => {
            const active = isNavTabActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchMainTab(item.id)}
                className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active ? 'text-teal-700' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[68px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Feedback Toast */}
      {feedbackToast && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-sm font-semibold shadow-lg whitespace-nowrap"
        >
          {feedbackToast}
        </div>
      )}

      {/* Voice / Question Modal */}
      <VoiceAssistantModal
        isOpen={voiceOpen}
        initialMode={voiceMode}
        initialQuestion={voiceInitialQuestion}
        focusedMessage={voiceFocusedMessage}
        existingHistory={voiceExistingHistory}
        language={language}
        speechRate={speechRate}
        autoSpeak={autoSpeak}
        messages={activeMessages}
        deadlines={deadlines}
        watchAlerts={watchAlerts}
        watchEvents={watchEvents}
        onClose={() => {
          setVoiceOpen(false);
          setVoiceInitialQuestion(undefined);
        }}
        onReturnHome={() => {
          setVoiceOpen(false);
          setVoiceInitialQuestion(undefined);
          goHome();
        }}
        onOpenMessage={(msgId) => {
          setVoiceOpen(false);
          setVoiceInitialQuestion(undefined);
          pushScreen({ screen: 'message-detail', messageId: msgId });
        }}
        onSaveTurn={handleSaveAssistantTurn}
      />

      {/* Message Watch Arrival Notification Modal */}
      <MessageWatchArrivalModal
        arrival={pendingArrival}
        language={language}
        prefs={watchPrefs}
        onReadMessage={(msgId) => {
          setPendingArrival(null);
          pushScreen({ screen: 'message-detail', messageId: msgId });
        }}
        onDismiss={() => setPendingArrival(null)}
      />

      {/* Personalised Audio Digest Compact Player */}
      <AudioDigestPlayerBar
        status={digestStatus}
        queue={digestQueue}
        currentIndex={digestIndex}
        readingFullContent={digestReadingFull}
        isPreparingAudio={digestPreparingAudio}
        errorMessage={digestError}
        skippedPlayedCount={digestSkippedCount}
        onPause={pauseAudioDigest}
        onResume={resumeAudioDigest}
        onPrevious={previousAudioDigestItem}
        onNext={nextAudioDigestItem}
        onStop={stopAudioDigest}
        onRetry={() => {
          unlockAudioPlayback();
          playDigestAt(
            digestIndexRef.current,
            digestSentenceIndexRef.current,
            digestReadingFullRef.current
          );
        }}
        onReadFullContent={readFullCurrentDigestItem}
        onListenAllNow={() => {
          unlockAudioPlayback();
          startPersonalisedAudioDigest('all');
        }}
        onOpenSettings={() => setAudioSettingsOpen(true)}
        onNavigateItem={(target) => pushScreen(target)}
      />

      {/* My Daily Listening Preferences Modal */}
      <AudioDigestSettingsModal
        isOpen={audioSettingsOpen}
        language={language}
        preferences={audioDigestPrefs}
        customTrackers={customTrackers}
        hiddenFeatureIds={hiddenFeatureIds}
        playedCount={audioPlayedIds.length}
        onClose={() => setAudioSettingsOpen(false)}
        onSavePreferences={(nextPrefs) => {
          applyAudioDigestPrefs(nextPrefs);
          showToast('Daily listening preferences saved');
        }}
        onResetListeningHistory={() => {
          setAudioPlayedIds([]);
          saveAudioDigestPlayedIdsForUser(userScopeRef.current, []);
          showToast('Listening history cleared for replay');
        }}
      />
    </div>
  );
}
