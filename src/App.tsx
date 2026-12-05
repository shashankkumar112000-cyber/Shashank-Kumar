import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  ClipboardList,
  Compass,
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
  ActivityRecord,
  ActivityReminderRecord,
  AudioDigestItem,
  AudioDigestPreferences,
  AuthConfigStatus,
  AutoPayMandate,
  AutoPayNotificationSettings,
  ConnectedGmailAccount,
  ConversationSession,
  CustomTracker,
  DeadlineStatus,
  DeadlineTask,
  DetectedNotificationTransaction,
  FinanceReminderRecord,
  GmailConnectionMode,
  GmailEmailCategory,
  GmailEmailItem,
  IncomingPaymentNotificationPayload,
  IngestedFinanceMessage,
  KhaasPalInvitation,
  KhaasPalRsvpStatus,
  LanguageCode,
  MessageCategory,
  MessageHomeVisibilityState,
  MessageWatchAlert,
  MessageWatchEvent,
  MessageWatchPreferences,
  MobileRechargeRecord,
  NavEntry,
  NewsletterItem,
  OfferBoxItem,
  OfferCategory,
  OfferDateFilter,
  PaymentAppId,
  PaymentOfferRecord,
  ScreenName,
  SmartExpenseTrackingState,
  SmsConnectionMode,
  VaaniMessage,
  VaaniSessionInfo,
  VerifiedMobileInfo,
} from './types/vaani';
import {
  DEMO_CASHBACK_OFFER_MESSAGES,
  DEMO_MESSAGES,
  DEMO_PAYMENT_SMS,
  INITIAL_CONVERSATIONS,
  INITIAL_DEADLINES,
  SUPPORTED_LANGUAGES,
  getUiCopy,
} from './data/demoData';
import { DEMO_KHAAS_PAL_INVITATIONS } from './data/demoKhaasPal';
import { buildDemoActivities } from './data/demoActivities';
import {
  computeActivityReminders,
  extractActivitiesFromMessages,
  mergeActivities,
} from './services/activityEngine';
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
  BackendAuthError,
  disconnectBackendGmailAccount,
  disconnectMobileNumber,
  fetchAuthConfigStatus,
  fetchAuthSession,
  fetchBackendGmailNewsletters,
  logoutVaaniSession,
  sendMobileOtp,
  startGoogleOAuthPopup,
  syncBackendGmailAccount,
  verifyMobileOtp,
} from './services/authClient';
import {
  isFirestoreSessionReady,
  saveAutoPaySettingsToFirestore,
  saveSmartExpenseConfigToFirestore,
  saveUserPreferencesToFirestore,
  subscribeAutoPayMandates,
  subscribeAutoPaySettings,
  subscribeCustomTrackers,
  subscribeGmailAccounts,
  subscribeKhaasPalItems,
  subscribeMobileRecharges,
  subscribePaymentOffers,
  subscribeSmartExpenseConfig,
  subscribeSmartExpenses,
  subscribeUserActivities,
  subscribeUserPreferences,
  subscribeWatchAlerts,
  syncAutoPayMandatesToFirestore,
  syncCustomTrackersToFirestore,
  syncGmailAccountsToFirestore,
  syncKhaasPalItemsToFirestore,
  syncMobileRechargesToFirestore,
  syncPaymentOffersToFirestore,
  syncSmartExpensesToFirestore,
  syncUserActivitiesToFirestore,
  syncUserPrivateProfile,
  syncWatchAlertsToFirestore,
} from './services/firestoreService';
import {
  DEFAULT_PINNED_HOME_MESSAGE_ID,
  getDefaultAutoPaySettings,
  getUserStorageScope,
  loadAudioDigestPlayedIdsForUser,
  loadAudioDigestPrefsForUser,
  loadAutoPaySettingsForUser,
  loadConnectedGmailAccounts,
  loadDeletedMessageIdsForUser,
  loadDismissedActivityReminderKeysForUser,
  loadDismissedFinanceReminderKeysForUser,
  loadHiddenFeaturesForUser,
  loadHiddenOfferIdsForUser,
  loadIngestedFinanceMessagesForUser,
  loadKhaasPalItemsForUser,
  loadManualSpamIdsForUser,
  loadPinnedHomeMessageIdForUser,
  loadReadNewsletterIdsForUser,
  loadRestoredNonSpamIdsForUser,
  loadSavedGmailSnapshotsForUser,
  loadSavedMessageIdsForUser,
  loadSmartExpenseStateForUser,
  loadStoredAutoPayMandatesForUser,
  loadStoredMobileRechargesForUser,
  loadStoredPaymentOffersForUser,
  loadUserActivitiesForUser,
  saveAudioDigestPlayedIdsForUser,
  saveAudioDigestPrefsForUser,
  saveAutoPaySettingsForUser,
  saveConnectedGmailAccounts,
  saveDeletedMessageIdsForUser,
  saveDismissedActivityReminderKeysForUser,
  saveDismissedFinanceReminderKeysForUser,
  saveHiddenFeaturesForUser,
  saveHiddenOfferIdsForUser,
  saveIngestedFinanceMessagesForUser,
  saveKhaasPalItemsForUser,
  saveManualSpamIdsForUser,
  savePinnedHomeMessageIdForUser,
  saveReadNewsletterIdsForUser,
  saveRestoredNonSpamIdsForUser,
  saveSavedGmailSnapshotsForUser,
  saveSavedMessageIdsForUser,
  saveSmartExpenseStateForUser,
  saveStoredAutoPayMandatesForUser,
  saveStoredMobileRechargesForUser,
  saveStoredPaymentOffersForUser,
  saveUserActivitiesForUser,
} from './services/userStorage';
import {
  classifyMessageSpam,
  type SpamClassificationResult,
} from './services/spamClassifier';
import {
  SPONSORED_LOCAL_BUSINESSES,
  VATIKA_SITAMARHI_BUSINESS,
} from './data/sponsoredLocalData';
import {
  drainQueuedAndroidPaymentNotifications,
  getAndroidNotificationRuntimeStatus,
  openAndroidNotificationSettings,
  syncConnectedAppsToAndroidBridge,
  type AndroidNotificationRuntimeStatus,
} from './services/androidNotificationBridge';
import { detectPaymentApp, parsePaymentNotification } from './services/paymentNotificationParser';
import { extractPaymentTransactions } from './services/moneyParser';
import {
  computeFinanceReminders,
  extractAutoPayAndRechargeRecords,
  getLocalTodayIso,
  mergeStoredAndExtractedMandates,
  mergeStoredAndExtractedRecharges,
} from './services/autopayRechargeParser';
import {
  extractPaymentOffers,
  mergeStoredAndExtractedPaymentOffers,
} from './services/cashbackOfferParser';
import {
  dismissFinanceReminderOnBackend,
  fetchBackendFinanceState,
  parseFinanceMessageWithBackend,
  restoreFinanceReminderOnBackend,
  saveAutoPaySettingsToBackend,
  syncFinanceRecordsToBackend,
} from './services/financeClient';
import {
  deleteKhaasPalInvitationOnBackend,
  fetchBackendKhaasPalInvitations,
  fetchSharedKhaasPalByCode,
  saveKhaasPalInvitationOnBackend,
  submitSharedKhaasPalRsvp,
} from './services/khaasPalClient';
import {
  clearInviteCodeFromLocation,
  extractInviteCodeFromLocation,
  mergeKhaasPalInvitations,
} from './services/khaasPalUtils';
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
import { HomeScreen } from './components/HomeScreen';
import type { NewsletterDatePreset } from './components/NewsletterScreen';
import { fetchLiveGmailNewsletters } from './services/newsletterClient';
import {
  GmailApiError,
  classifyGmailEmailsBatch,
  fetchBackendGmailEmailDetail,
  fetchBackendGmailInbox,
  fetchLiveGmailEmailDetail,
  fetchLiveGmailInbox,
  trashBackendGmailEmail,
  trashLiveGmailEmail,
} from './services/gmailInboxClient';
import { buildDemoGmailEmails } from './data/demoGmail';
import { extractOffersFromAuthorizedMessages } from './services/offerExtractor';
import {
  AudioDigestPlayerBar,
  type AudioDigestStatus,
} from './components/AudioDigestPlayerBar';
import { VaaniSetuLogo } from './components/VaaniSetuLogo';
import { getGoogleMapsApiKey } from './services/googleMapsHelper';

const VoiceAssistantModal = lazy(() =>
  import('./components/VoiceAssistantModal').then((m) => ({
    default: m.VoiceAssistantModal,
  }))
);
const MessagesScreen = lazy(() =>
  import('./components/MessagesScreen').then((m) => ({
    default: m.MessagesScreen,
  }))
);
const MessageDetailScreen = lazy(() =>
  import('./components/MessageDetailScreen').then((m) => ({
    default: m.MessageDetailScreen,
  }))
);
const DeadlinesScreen = lazy(() =>
  import('./components/DeadlinesScreen').then((m) => ({
    default: m.DeadlinesScreen,
  }))
);
const UpdatesScreen = lazy(() =>
  import('./components/UpdatesScreen').then((m) => ({
    default: m.UpdatesScreen,
  }))
);
const HistoryScreen = lazy(() =>
  import('./components/HistoryScreen').then((m) => ({
    default: m.HistoryScreen,
  }))
);
const ConversationDetailScreen = lazy(() =>
  import('./components/ConversationDetailScreen').then((m) => ({
    default: m.ConversationDetailScreen,
  }))
);
const LanguageSettingsScreen = lazy(() =>
  import('./components/LanguageSettingsScreen').then((m) => ({
    default: m.LanguageSettingsScreen,
  }))
);
const ConnectedAccountsScreen = lazy(() =>
  import('./components/ConnectedAccountsScreen').then((m) => ({
    default: m.ConnectedAccountsScreen,
  }))
);
const MoneySummaryScreen = lazy(() =>
  import('./components/MoneySummaryScreen').then((m) => ({
    default: m.MoneySummaryScreen,
  }))
);
const CustomSpaceScreen = lazy(() =>
  import('./components/CustomSpaceScreen').then((m) => ({
    default: m.CustomSpaceScreen,
  }))
);
const MessageWatchScreen = lazy(() =>
  import('./components/MessageWatchScreen').then((m) => ({
    default: m.MessageWatchScreen,
  }))
);
const MessageWatchArrivalModal = lazy(() =>
  import('./components/MessageWatchArrivalModal').then((m) => ({
    default: m.MessageWatchArrivalModal,
  }))
);
const FamilyConnectScreen = lazy(() =>
  import('./components/FamilyConnectScreen').then((m) => ({
    default: m.FamilyConnectScreen,
  }))
);
const NewsletterScreen = lazy(() =>
  import('./components/NewsletterScreen').then((m) => ({
    default: m.NewsletterScreen,
  }))
);
const NewsletterDetailScreen = lazy(() =>
  import('./components/NewsletterDetailScreen').then((m) => ({
    default: m.NewsletterDetailScreen,
  }))
);
const OfferBoxScreen = lazy(() =>
  import('./components/OfferBoxScreen').then((m) => ({
    default: m.OfferBoxScreen,
  }))
);
const OfferBoxDetailScreen = lazy(() =>
  import('./components/OfferBoxDetailScreen').then((m) => ({
    default: m.OfferBoxDetailScreen,
  }))
);
const HiddenFeaturesScreen = lazy(() =>
  import('./components/HiddenFeaturesScreen').then((m) => ({
    default: m.HiddenFeaturesScreen,
  }))
);
const SavedMessagesScreen = lazy(() =>
  import('./components/SavedMessagesScreen').then((m) => ({
    default: m.SavedMessagesScreen,
  }))
);
const SpamMessagesScreen = lazy(() =>
  import('./components/SpamMessagesScreen').then((m) => ({
    default: m.SpamMessagesScreen,
  }))
);
const SponsoredStoreScreen = lazy(() =>
  import('./components/SponsoredStoreScreen').then((m) => ({
    default: m.SponsoredStoreScreen,
  }))
);
const AudioDigestSettingsModal = lazy(() =>
  import('./components/AudioDigestSettingsModal').then((m) => ({
    default: m.AudioDigestSettingsModal,
  }))
);
const GmailScreen = lazy(() =>
  import('./components/GmailScreen').then((m) => ({
    default: m.GmailScreen,
  }))
);
const GmailDetailScreen = lazy(() =>
  import('./components/GmailDetailScreen').then((m) => ({
    default: m.GmailDetailScreen,
  }))
);
const KhaasPalScreen = lazy(() =>
  import('./components/KhaasPalScreen').then((m) => ({
    default: m.KhaasPalScreen,
  }))
);
const KhaasPalInteractiveExperience = lazy(() =>
  import('./components/KhaasPalInteractiveExperience').then((m) => ({
    default: m.KhaasPalInteractiveExperience,
  }))
);
const MapsExplorerScreen = lazy(() =>
  import('./components/MapsExplorerScreen').then((m) => ({
    default: m.MapsExplorerScreen,
  }))
);
const MyActivitiesScreen = lazy(() =>
  import('./components/MyActivitiesScreen').then((m) => ({
    default: m.MyActivitiesScreen,
  }))
);

let cachedDemoNewslettersPromise: Promise<NewsletterItem[]> | null = null;
function loadDemoNewslettersLazy(): Promise<NewsletterItem[]> {
  if (!cachedDemoNewslettersPromise) {
    cachedDemoNewslettersPromise = import('./data/demoNewsletters').then((m) =>
      m.getDemoNewsletters()
    );
  }
  return cachedDemoNewslettersPromise;
}

let cachedDemoOffersPromise: Promise<OfferBoxItem[]> | null = null;
function loadDemoOffersLazy(): Promise<OfferBoxItem[]> {
  if (!cachedDemoOffersPromise) {
    cachedDemoOffersPromise = import('./data/demoOffers').then((m) => m.getDemoOffers());
  }
  return cachedDemoOffersPromise;
}

const ScreenSuspenseFallback: React.FC = () => (
  <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center text-sm font-semibold text-slate-600">
    Loading section...
  </div>
);

const CUSTOM_TRACKERS_STORAGE_KEY = 'vaanisetu_custom_trackers_v1';
const SPEECH_RATE_STORAGE_KEY = 'vaanisetu_speech_rate_v1';
const WATCH_ALERTS_STORAGE_KEY = 'vaanisetu_watch_alerts_v1';
const WATCH_PREFS_STORAGE_KEY = 'vaanisetu_watch_prefs_v1';
const WATCH_EVENTS_STORAGE_KEY = 'vaanisetu_watch_events_v1';
const SIMULATED_SMS_STORAGE_KEY = 'vaanisetu_watch_sim_sms_v1';

export default function App() {
  // Navigation stack preserves context on Back
  const [navStack, setNavStack] = useState<NavEntry[]>([{ screen: 'home' }]);
  const googleMapsApiKey = getGoogleMapsApiKey();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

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
  const [newsletterLanguage, setNewsletterLanguage] = useState<LanguageCode>(language);

  useEffect(() => {
    setNewsletterLanguage(language);
  }, [language]);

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
  const [sessionInfo, setSessionInfo] = useState<VaaniSessionInfo | null>(null);
  const sessionInfoRef = useRef<VaaniSessionInfo | null>(null);
  sessionInfoRef.current = sessionInfo;
  const [authConfig, setAuthConfig] = useState<AuthConfigStatus | null>(null);
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('vaanisetu_remember_me_v1');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [signingInWithGoogle, setSigningInWithGoogle] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionBannerDismissed, setSessionBannerDismissed] = useState(false);
  const [mobileVerification, setMobileVerification] = useState<VerifiedMobileInfo | null>(null);
  const [liveGmailMessagesByAccount, setLiveGmailMessagesByAccount] = useState<
    Record<string, VaaniMessage[]>
  >({});
  const [gmailInboxByAccount, setGmailInboxByAccount] = useState<
    Record<
      string,
      {
        emails: GmailEmailItem[];
        nextPageToken: string | null;
        loading: boolean;
        loadingMore: boolean;
        error: string | null;
      }
    >
  >({});
  const [selectedGmailAccountFilter, setSelectedGmailAccountFilter] = useState<'all' | string>('all');
  const [demoGmailEmails, setDemoGmailEmails] = useState<GmailEmailItem[]>([]);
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

  useEffect(() => {
    if (gmailDemoSimulated && gmailAccounts.length === 0) {
      setDemoGmailEmails((prev) =>
        prev.length > 0 ? prev : buildDemoGmailEmails('demo.user@gmail.com')
      );
    } else if (!gmailDemoSimulated) {
      setDemoGmailEmails([]);
    }
  }, [gmailDemoSimulated, gmailAccounts.length]);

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

  // Newsletter Padhein state (lazy-loaded demonstration newsletters + optional live Gmail newsletters)
  const [demoNewsletters, setDemoNewsletters] = useState<NewsletterItem[]>([]);
  const ensureDemoNewsletters = useCallback(async (): Promise<NewsletterItem[]> => {
    const items = await loadDemoNewslettersLazy();
    setDemoNewsletters((prev) => (prev.length > 0 ? prev : items));
    return items;
  }, []);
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

  // OfferBox (Offers Padhein) state (lazy-loaded sample offers + live authorised Gmail promos)
  const [demoOffers, setDemoOffers] = useState<OfferBoxItem[]>([]);
  const ensureDemoOffers = useCallback(async (): Promise<OfferBoxItem[]> => {
    const items = await loadDemoOffersLazy();
    setDemoOffers((prev) => (prev.length > 0 ? prev : items));
    return items;
  }, []);
  const [offerCategory, setOfferCategory] = useState<'All Offers' | OfferCategory>(
    'All Offers'
  );
  const [offerDateFilter, setOfferDateFilter] = useState<OfferDateFilter>('all');

  const liveExtractedOffers = useMemo(
    () =>
      gmailMode === 'oauth_live'
        ? extractOffersFromAuthorizedMessages(liveGmailMessages)
        : [],
    [gmailMode, liveGmailMessages]
  );

  const combinedOffers = useMemo(
    () => [...liveExtractedOffers, ...demoOffers],
    [liveExtractedOffers, demoOffers]
  );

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
  const toastTimerRef = useRef<number | null>(null);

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

      void syncGmailInboxForAccount({
        id: account.id,
        email: account.email,
        slotName: DEFAULT_FIREBASE_APP_NAME,
      });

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

  const syncBackendAccount = async (
    accountId: string
  ): Promise<{ messageCount: number; newsletterCount: number }> => {
    setGmailAccounts((prev) =>
      prev.map((acc) =>
        acc.id === accountId ? { ...acc, isLoading: true, error: null } : acc
      )
    );

    try {
      const res = await syncBackendGmailAccount(accountId);
      setLiveGmailMessagesByAccount((prev) => ({
        ...prev,
        [accountId]: res.messages,
      }));
      setLiveNewslettersByAccount((prev) => ({
        ...prev,
        [accountId]: res.newsletters,
      }));
      processIncomingWatchMatches(res.messages);

      setGmailAccounts((prev) =>
        prev.map((acc) => (acc.id === accountId ? { ...res.account, isLoading: false } : acc))
      );

      void syncGmailInboxForAccount(res.account);

      return {
        messageCount: res.messages.length,
        newsletterCount: res.newsletters.length,
      };
    } catch (err) {
      const backendErr = err instanceof BackendAuthError ? err : null;
      const errMsg =
        err instanceof Error
          ? err.message
          : 'Unable to sync emails for this Gmail account.';

      const nextStatus: ConnectedGmailAccount['status'] =
        backendErr?.code === 'REVOKED'
          ? 'revoked'
          : backendErr?.code === 'SESSION_EXPIRED'
            ? 'session_expired'
            : 'error';

      setGmailAccounts((prev) =>
        prev.map((acc) =>
          acc.id === accountId
            ? {
                ...acc,
                status: nextStatus,
                isLoading: false,
                error: errMsg,
              }
            : acc
        )
      );

      if (backendErr?.status === 401 && backendErr.code === 'UNAUTHENTICATED') {
        setSessionInfo((prev) =>
          prev ? { ...prev, authenticated: false, sessionExpired: true } : prev
        );
      }

      throw err;
    }
  };

  const applyAiCategoriesToInboxAccount = useCallback(
    (accountId: string, batch: GmailEmailItem[]) => {
      if (batch.length === 0) return;
      void classifyGmailEmailsBatch(batch).then((aiCategories) => {
        const entries = Object.entries(aiCategories);
        if (entries.length === 0) return;
        const map = new Map<string, GmailEmailCategory>(entries as Array<[string, GmailEmailCategory]>);
        setGmailInboxByAccount((prev) => {
          const curr = prev[accountId];
          if (!curr) return prev;
          return {
            ...prev,
            [accountId]: {
              ...curr,
              emails: curr.emails.map((em) => {
                const aiCat = map.get(em.id);
                return aiCat ? { ...em, category: aiCat } : em;
              }),
            },
          };
        });
      });
    },
    []
  );

  const syncGmailInboxForAccount = useCallback(
    async (
      account: { id: string; email: string; slotName: string },
      options?: { pageToken?: string | null; q?: string; append?: boolean }
    ) => {
      const append = Boolean(options?.append);
      setGmailInboxByAccount((prev) => {
        const curr = prev[account.id] ?? {
          emails: [],
          nextPageToken: null,
          loading: false,
          loadingMore: false,
          error: null,
        };
        return {
          ...prev,
          [account.id]: {
            ...curr,
            loading: !append,
            loadingMore: append,
            error: null,
          },
        };
      });

      try {
        let pageResult;
        if (account.slotName === 'oauth_backend') {
          pageResult = await fetchBackendGmailInbox(account.id, {
            pageToken: options?.pageToken,
            maxResults: 30,
            q: options?.q,
          });
        } else {
          const token = getAccountAccessToken(account.id);
          if (!token) {
            throw new GmailApiError(
              'Google session expired for this Gmail account. Please reconnect.',
              401,
              'SESSION_EXPIRED'
            );
          }
          pageResult = await fetchLiveGmailInbox(token, {
            pageToken: options?.pageToken,
            maxResults: 30,
            q: options?.q,
            sourceAccount: { id: account.id, email: account.email },
          });
        }

        setGmailInboxByAccount((prev) => {
          const curr = prev[account.id]?.emails ?? [];
          const merged = append ? [...curr, ...pageResult.emails] : pageResult.emails;
          const deduped: GmailEmailItem[] = [];
          const seen = new Set<string>();
          for (const item of merged) {
            if (seen.has(item.id)) continue;
            seen.add(item.id);
            deduped.push(item);
          }
          deduped.sort((a, b) => b.receivedAtMs - a.receivedAtMs);
          return {
            ...prev,
            [account.id]: {
              emails: deduped,
              nextPageToken: pageResult.nextPageToken ?? null,
              loading: false,
              loadingMore: false,
              error: null,
            },
          };
        });

        applyAiCategoriesToInboxAccount(account.id, pageResult.emails);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to fetch emails from this Gmail account.';
        setGmailInboxByAccount((prev) => {
          const curr = prev[account.id] ?? {
            emails: [],
            nextPageToken: null,
            loading: false,
            loadingMore: false,
            error: null,
          };
          return {
            ...prev,
            [account.id]: {
              ...curr,
              loading: false,
              loadingMore: false,
              error: message,
            },
          };
        });
      }
    },
    [applyAiCategoriesToInboxAccount]
  );

  // Per-user storage scope for Hidden Features & Smart Expense Tracking
  const [userScope, setUserScope] = useState<string>('guest');
  const userScopeRef = useRef<string>('guest');
  userScopeRef.current = userScope;

  const applyUserScopeChange = (nextScope: string) => {
    if (nextScope === userScopeRef.current) return;
    userScopeRef.current = nextScope;
    setUserScope(nextScope);
    setHiddenFeatureIds(loadHiddenFeaturesForUser(nextScope));
    setHiddenOfferIds(loadHiddenOfferIdsForUser(nextScope));
    setReadNewsletterIds(loadReadNewsletterIdsForUser(nextScope));
    setPinnedHomeMessageId(loadPinnedHomeMessageIdForUser(nextScope));
    setSavedMessageIds(loadSavedMessageIdsForUser(nextScope));
    setSavedGmailSnapshots(loadSavedGmailSnapshotsForUser(nextScope));
    setManualSpamMessageIds(loadManualSpamIdsForUser(nextScope));
    setRestoredNonSpamMessageIds(loadRestoredNonSpamIdsForUser(nextScope));
    setDeletedMessageIds(loadDeletedMessageIdsForUser(nextScope));
    setHiddenPinnedMessageIds([]);
    setSmartExpenseState(loadSmartExpenseStateForUser(nextScope));
    setAudioDigestPrefs(loadAudioDigestPrefsForUser(nextScope));
    setAudioPlayedIds(loadAudioDigestPlayedIdsForUser(nextScope));
    setAutoPaySettings(loadAutoPaySettingsForUser(nextScope));
    setDismissedFinanceReminderKeys(loadDismissedFinanceReminderKeysForUser(nextScope));
    setIngestedFinanceMessages(loadIngestedFinanceMessagesForUser(nextScope));
    setStoredAutoPayMandates(loadStoredAutoPayMandatesForUser(nextScope));
    setStoredMobileRecharges(loadStoredMobileRechargesForUser(nextScope));
    setStoredPaymentOffers(loadStoredPaymentOffersForUser(nextScope));
    setStoredKhaasPalItems(loadKhaasPalItemsForUser(nextScope));
    setStoredUserActivities(loadUserActivitiesForUser(nextScope));
    setDismissedActivityReminderKeys(loadDismissedActivityReminderKeysForUser(nextScope));
    if (digestStatusRef.current !== 'idle') {
      stopAudioDigest();
    }
  };

  const [hiddenFeatureIds, setHiddenFeatureIds] = useState<string[]>(() =>
    loadHiddenFeaturesForUser('guest')
  );
  const [hiddenOfferIds, setHiddenOfferIds] = useState<string[]>(() =>
    loadHiddenOfferIdsForUser('guest')
  );
  const [readNewsletterIds, setReadNewsletterIds] = useState<string[]>(() =>
    loadReadNewsletterIdsForUser('guest')
  );
  const [pinnedHomeMessageId, setPinnedHomeMessageId] = useState<string | null>(() =>
    loadPinnedHomeMessageIdForUser('guest')
  );
  const [savedMessageIds, setSavedMessageIds] = useState<string[]>(() =>
    loadSavedMessageIdsForUser('guest')
  );
  const [savedGmailSnapshots, setSavedGmailSnapshots] = useState<
    Record<string, GmailEmailItem>
  >(() => loadSavedGmailSnapshotsForUser('guest'));
  const [manualSpamMessageIds, setManualSpamMessageIds] = useState<string[]>(() =>
    loadManualSpamIdsForUser('guest')
  );
  const [restoredNonSpamMessageIds, setRestoredNonSpamMessageIds] = useState<string[]>(() =>
    loadRestoredNonSpamIdsForUser('guest')
  );
  const [deletedMessageIds, setDeletedMessageIds] = useState<string[]>(() =>
    loadDeletedMessageIdsForUser('guest')
  );
  const pinnedHomeMessageIdRef = useRef<string | null>(pinnedHomeMessageId);
  pinnedHomeMessageIdRef.current = pinnedHomeMessageId;
  const [hiddenPinnedMessageIds, setHiddenPinnedMessageIds] = useState<string[]>([]);
  const [smartExpenseState, setSmartExpenseState] = useState<SmartExpenseTrackingState>(() =>
    loadSmartExpenseStateForUser('guest')
  );
  const smartExpenseStateRef = useRef<SmartExpenseTrackingState>(smartExpenseState);
  smartExpenseStateRef.current = smartExpenseState;

  const [autoPaySettings, setAutoPaySettings] = useState<AutoPayNotificationSettings>(() =>
    loadAutoPaySettingsForUser('guest')
  );
  const autoPaySettingsRef = useRef<AutoPayNotificationSettings>(autoPaySettings);
  autoPaySettingsRef.current = autoPaySettings;
  const [dismissedFinanceReminderKeys, setDismissedFinanceReminderKeys] = useState<string[]>(() =>
    loadDismissedFinanceReminderKeysForUser('guest')
  );
  const dismissedFinanceReminderKeysRef = useRef<string[]>(dismissedFinanceReminderKeys);
  dismissedFinanceReminderKeysRef.current = dismissedFinanceReminderKeys;
  const dismissingReminderKeysRef = useRef<Set<string>>(new Set());
  const restoringReminderKeysRef = useRef<Set<string>>(new Set());
  const lastFinanceDismissMutationAtRef = useRef<number>(0);
  const [ingestedFinanceMessages, setIngestedFinanceMessages] = useState<IngestedFinanceMessage[]>(() =>
    loadIngestedFinanceMessagesForUser('guest')
  );
  const [storedAutoPayMandates, setStoredAutoPayMandates] = useState<AutoPayMandate[]>(() =>
    loadStoredAutoPayMandatesForUser('guest')
  );
  const [storedMobileRecharges, setStoredMobileRecharges] = useState<MobileRechargeRecord[]>(() =>
    loadStoredMobileRechargesForUser('guest')
  );
  const [storedPaymentOffers, setStoredPaymentOffers] = useState<PaymentOfferRecord[]>(() =>
    loadStoredPaymentOffersForUser('guest')
  );
  const [storedKhaasPalItems, setStoredKhaasPalItems] = useState<KhaasPalInvitation[]>(() =>
    loadKhaasPalItemsForUser('guest')
  );
  const [storedUserActivities, setStoredUserActivities] = useState<ActivityRecord[]>(() =>
    loadUserActivitiesForUser('guest')
  );
  const [dismissedActivityReminderKeys, setDismissedActivityReminderKeys] = useState<string[]>(() =>
    loadDismissedActivityReminderKeysForUser('guest')
  );
  const [activeKhaasPalInvitationId, setActiveKhaasPalInvitationId] = useState<string | null>(null);
  const [sharedModalInvitation, setSharedModalInvitation] = useState<KhaasPalInvitation | null>(null);
  const backendFinanceHydratedRef = useRef(false);
  const lastBackendFinanceSyncSigRef = useRef('');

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

  const applyHiddenFeatures = useCallback(
    (updater: (prev: string[]) => string[]) => {
      const scope = userScopeRef.current;
      setHiddenFeatureIds((prev) => {
        const next = Array.from(new Set(updater(prev)));
        saveHiddenFeaturesForUser(scope, next);
        return next;
      });
    },
    []
  );

  const applyHideOffer = (offerId: string) => {
    const scope = userScopeRef.current;
    setHiddenOfferIds((prev) => {
      if (prev.includes(offerId)) return prev;
      const next = [offerId, ...prev];
      saveHiddenOfferIdsForUser(scope, next);
      return next;
    });
    showToast('Offer moved to Hidden Offers.');
  };

  const applyRestoreOffer = (offerId: string) => {
    const scope = userScopeRef.current;
    setHiddenOfferIds((prev) => {
      if (!prev.includes(offerId)) return prev;
      const next = prev.filter((id) => id !== offerId);
      saveHiddenOfferIdsForUser(scope, next);
      return next;
    });
    showToast('Offer restored to OfferBox.');
  };

  const markNewsletterAsRead = (newsletterId: string) => {
    if (!newsletterId) return;
    const scope = userScopeRef.current;
    setReadNewsletterIds((prev) => {
      if (prev.includes(newsletterId)) return prev;
      const next = [newsletterId, ...prev];
      saveReadNewsletterIdsForUser(scope, next);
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

  const applyAutoPaySettings = (nextSettings: AutoPayNotificationSettings) => {
    const clampedDays = Math.min(60, Math.max(1, Math.round(nextSettings.daysBefore || 2)));
    const normalized: AutoPayNotificationSettings = {
      preset: nextSettings.preset,
      daysBefore: clampedDays,
    };
    const scope = userScopeRef.current;
    setAutoPaySettings(normalized);
    saveAutoPaySettingsForUser(scope, normalized);
    void saveAutoPaySettingsToBackend(normalized);
    showToast(`AutoPay reminder set to ${clampedDays} ${clampedDays === 1 ? 'day' : 'days'} before payment`);
  };

  const handleDismissFinanceReminder = useCallback(
    async (reminder: FinanceReminderRecord) => {
      const dismissKey = reminder.dismissKey;
      if (!dismissKey || dismissingReminderKeysRef.current.has(dismissKey)) {
        return;
      }

      const scope = userScopeRef.current;
      const wasAlreadyDismissed =
        dismissedFinanceReminderKeysRef.current.includes(dismissKey);

      dismissingReminderKeysRef.current.add(dismissKey);
      lastFinanceDismissMutationAtRef.current = Date.now();

      // Optimistically remove the selected card from the Home Screen immediately
      if (!wasAlreadyDismissed) {
        setDismissedFinanceReminderKeys((prev) =>
          prev.includes(dismissKey) ? prev : [dismissKey, ...prev].slice(0, 200)
        );
      }

      try {
        const persisted = await dismissFinanceReminderOnBackend({
          dismissKey,
          reminderType: reminder.reminderType,
          relatedRecordId: reminder.relatedRecordId,
          targetDate: reminder.targetDate,
        });

        if (!persisted) {
          if (!wasAlreadyDismissed && userScopeRef.current === scope) {
            setDismissedFinanceReminderKeys((prev) =>
              prev.filter((k) => k !== dismissKey)
            );
          }
          showToast('Unable to dismiss notification. Please try again.');
          return;
        }

        let updatedKeys: string[] = [];
        if (userScopeRef.current === scope) {
          const base = dismissedFinanceReminderKeysRef.current;
          updatedKeys = base.includes(dismissKey)
            ? base
            : [dismissKey, ...base].slice(0, 200);
          setDismissedFinanceReminderKeys(updatedKeys);
          saveDismissedFinanceReminderKeysForUser(scope, updatedKeys);
        } else {
          const scopeKeys = loadDismissedFinanceReminderKeysForUser(scope);
          updatedKeys = scopeKeys.includes(dismissKey)
            ? scopeKeys
            : [dismissKey, ...scopeKeys].slice(0, 200);
          saveDismissedFinanceReminderKeysForUser(scope, updatedKeys);
        }

        const uid = firebaseUidRef.current;
        if (firestoreReadyRef.current.autoPaySettings && isFirestoreSessionReady(uid)) {
          lastFinanceDismissMutationAtRef.current = Date.now();
          void saveAutoPaySettingsToFirestore(uid, {
            settings: autoPaySettingsRef.current,
            dismissedReminderKeys: updatedKeys,
          }).catch((err) => {
            console.error('Failed to sync dismissed reminder to Firestore:', err);
          });
        }

        showToast('Notification dismissed. Your original record is still saved.');
      } finally {
        dismissingReminderKeysRef.current.delete(dismissKey);
      }
    },
    []
  );

  const handleRestoreFinanceReminder = useCallback(
    async (reminder: FinanceReminderRecord) => {
      const dismissKey = reminder.dismissKey;
      if (!dismissKey || restoringReminderKeysRef.current.has(dismissKey)) {
        return;
      }

      const scope = userScopeRef.current;
      const wasDismissed =
        dismissedFinanceReminderKeysRef.current.includes(dismissKey);

      restoringReminderKeysRef.current.add(dismissKey);
      lastFinanceDismissMutationAtRef.current = Date.now();

      // Optimistically restore the selected card to the Home Screen immediately
      setDismissedFinanceReminderKeys((prev) =>
        prev.filter((k) => k !== dismissKey)
      );

      try {
        const restored = await restoreFinanceReminderOnBackend(dismissKey);
        if (!restored) {
          if (wasDismissed && userScopeRef.current === scope) {
            setDismissedFinanceReminderKeys((prev) =>
              prev.includes(dismissKey) ? prev : [dismissKey, ...prev].slice(0, 200)
            );
          }
          showToast('Unable to restore notification. Please try again.');
          return;
        }

        let updatedKeys: string[] = [];
        if (userScopeRef.current === scope) {
          updatedKeys = dismissedFinanceReminderKeysRef.current.filter(
            (k) => k !== dismissKey
          );
          setDismissedFinanceReminderKeys(updatedKeys);
          saveDismissedFinanceReminderKeysForUser(scope, updatedKeys);
        } else {
          const scopeKeys = loadDismissedFinanceReminderKeysForUser(scope);
          updatedKeys = scopeKeys.filter((k) => k !== dismissKey);
          saveDismissedFinanceReminderKeysForUser(scope, updatedKeys);
        }

        const uid = firebaseUidRef.current;
        if (firestoreReadyRef.current.autoPaySettings && isFirestoreSessionReady(uid)) {
          lastFinanceDismissMutationAtRef.current = Date.now();
          void saveAutoPaySettingsToFirestore(uid, {
            settings: autoPaySettingsRef.current,
            dismissedReminderKeys: updatedKeys,
          }).catch((err) => {
            console.error('Failed to sync restored reminder to Firestore:', err);
          });
        }

        showToast('Notification restored to Home Screen.');
      } finally {
        restoringReminderKeysRef.current.delete(dismissKey);
      }
    },
    []
  );

  const handleIngestFinanceMessage = async (
    rawText: string,
    sender?: string
  ): Promise<{ detected: boolean; message: string }> => {
    const cleanText = rawText.trim();
    if (!cleanText) {
      return { detected: false, message: 'Please enter a valid SMS or alert message.' };
    }
    const todayIso = getLocalTodayIso();
    const res = await parseFinanceMessageWithBackend({
      rawText: cleanText,
      sender: sender || 'Bank / Telecom SMS',
      dateIso: todayIso,
      channel: 'Manual',
    });

    const scope = userScopeRef.current;
    const entry: IngestedFinanceMessage = {
      id: `fin-msg-${Date.now()}`,
      rawText: cleanText,
      sender: sender || 'Bank / Telecom SMS',
      dateIso: todayIso,
      channel: 'Manual',
      createdAt: new Date().toISOString(),
    };

    if (res?.detectedType === 'autopay' && res.mandate) {
      const mandate = res.mandate;
      setStoredAutoPayMandates((prev) => {
        const next = mergeStoredAndExtractedMandates(prev, [mandate]);
        saveStoredAutoPayMandatesForUser(scope, next);
        return next;
      });
      setIngestedFinanceMessages((prev) => {
        const next = [entry, ...prev].slice(0, 120);
        saveIngestedFinanceMessagesForUser(scope, next);
        return next;
      });
      showToast(`AutoPay updated: ${mandate.serviceName}`);
      return {
        detected: true,
        message: `Detected AutoPay (${mandate.serviceName} · ${mandate.paymentStatus}).`,
      };
    }

    if (res?.detectedType === 'recharge' && res.recharge) {
      const rec = res.recharge;
      setStoredMobileRecharges((prev) => {
        const next = mergeStoredAndExtractedRecharges(prev, [rec]);
        saveStoredMobileRechargesForUser(scope, next);
        return next;
      });
      setIngestedFinanceMessages((prev) => {
        const next = [entry, ...prev].slice(0, 120);
        saveIngestedFinanceMessagesForUser(scope, next);
        return next;
      });
      showToast(`Mobile Recharge recorded: ${rec.operator}`);
      return {
        detected: true,
        message: `Detected Mobile Recharge (${rec.operator}${rec.amount !== null ? ` ₹${rec.amount}` : ''}).`,
      };
    }

    if (res?.detectedType === 'offer' && res.offer) {
      const offer = res.offer;
      setStoredPaymentOffers((prev) => {
        const next = mergeStoredAndExtractedPaymentOffers(prev, [offer]);
        saveStoredPaymentOffersForUser(scope, next);
        return next;
      });
      setIngestedFinanceMessages((prev) => {
        const next = [entry, ...prev].slice(0, 120);
        saveIngestedFinanceMessagesForUser(scope, next);
        return next;
      });
      showToast(`Offer detected: ${offer.paymentPlatform}`);
      return {
        detected: true,
        message: `Detected ${offer.paymentPlatform} ${offer.offerTypeLabel}.`,
      };
    }

    // Fallback: run client-side parser in case backend route is temporarily unreachable
    const localResult = extractAutoPayAndRechargeRecords({
      messages: [],
      smsMode: 'disconnected',
      ingestedMessages: [entry],
    });
    if (localResult.autoPayMandates.length > 0 || localResult.mobileRecharges.length > 0) {
      setIngestedFinanceMessages((prev) => {
        const next = [entry, ...prev].slice(0, 120);
        saveIngestedFinanceMessagesForUser(scope, next);
        return next;
      });
      if (localResult.autoPayMandates.length > 0) {
        setStoredAutoPayMandates((prev) => {
          const next = mergeStoredAndExtractedMandates(prev, localResult.autoPayMandates);
          saveStoredAutoPayMandatesForUser(scope, next);
          return next;
        });
        showToast(`AutoPay detected: ${localResult.autoPayMandates[0].serviceName}`);
        return {
          detected: true,
          message: `Detected AutoPay (${localResult.autoPayMandates[0].serviceName}).`,
        };
      }
      setStoredMobileRecharges((prev) => {
        const next = mergeStoredAndExtractedRecharges(prev, localResult.mobileRecharges);
        saveStoredMobileRechargesForUser(scope, next);
        return next;
      });
      showToast(`Recharge detected: ${localResult.mobileRecharges[0].operator}`);
      return {
        detected: true,
        message: `Detected Mobile Recharge (${localResult.mobileRecharges[0].operator}).`,
      };
    }

    const localOffers = extractPaymentOffers({
      messages: [],
      smsMode: 'disconnected',
      ingestedMessages: [entry],
    });
    if (localOffers.length > 0) {
      const offer = localOffers[0];
      setIngestedFinanceMessages((prev) => {
        const next = [entry, ...prev].slice(0, 120);
        saveIngestedFinanceMessagesForUser(scope, next);
        return next;
      });
      setStoredPaymentOffers((prev) => {
        const next = mergeStoredAndExtractedPaymentOffers(prev, localOffers);
        saveStoredPaymentOffersForUser(scope, next);
        return next;
      });
      showToast(`Offer detected: ${offer.paymentPlatform}`);
      return {
        detected: true,
        message: `Detected ${offer.paymentPlatform} ${offer.offerTypeLabel}.`,
      };
    }

    return {
      detected: false,
      message:
        'No AutoPay mandate, Mobile Recharge, or Payment App Offer details found in this message.',
    };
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
    const combinedNotificationText = `${payload.title} ${payload.body}`.trim();
    const detectedNotifApp = detectPaymentApp(
      combinedNotificationText,
      payload.appId,
      payload.packageName
    );
    const notifOfferEntry: IngestedFinanceMessage = {
      id: `notif-offer-${payload.id || Date.now()}`,
      rawText: combinedNotificationText,
      sender: detectedNotifApp.appName,
      dateIso: getLocalTodayIso(),
      channel: 'Notification',
      createdAt: new Date().toISOString(),
    };
    const notifOffers = extractPaymentOffers({
      messages: [],
      smsMode: 'disconnected',
      ingestedMessages: [notifOfferEntry],
    });
    if (notifOffers.length > 0 && current.enabledApps[detectedNotifApp.appId]) {
      const scope = userScopeRef.current;
      setIngestedFinanceMessages((prev) => {
        if (prev.some((m) => m.id === notifOfferEntry.id || m.rawText === notifOfferEntry.rawText)) {
          return prev;
        }
        const next = [notifOfferEntry, ...prev].slice(0, 120);
        saveIngestedFinanceMessagesForUser(scope, next);
        return next;
      });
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

    const todayIso = getLocalTodayIso();
    const notifEntry: IngestedFinanceMessage = {
      id: `notif-${payload.id || Date.now()}`,
      rawText: combinedNotificationText,
      sender: parsed.appName,
      dateIso: todayIso,
      channel: 'Notification',
      createdAt: new Date().toISOString(),
    };
    const notifFinance = extractAutoPayAndRechargeRecords({
      messages: [],
      smsMode: 'disconnected',
      ingestedMessages: [notifEntry],
    });
    if (notifFinance.autoPayMandates.length > 0 || notifFinance.mobileRecharges.length > 0) {
      const scope = userScopeRef.current;
      setIngestedFinanceMessages((prev) => {
        if (prev.some((m) => m.id === notifEntry.id || m.rawText === notifEntry.rawText)) {
          return prev;
        }
        const next = [notifEntry, ...prev].slice(0, 120);
        saveIngestedFinanceMessagesForUser(scope, next);
        return next;
      });
    }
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

  const firebaseUidRef = useRef<string | null>(null);
  const isApplyingFirestoreSnapshotRef = useRef<boolean>(false);
  const firestoreUnsubsRef = useRef<Array<() => void>>([]);
  const firestoreReadyRef = useRef({
    prefs: false,
    smartCfg: false,
    smartTxns: false,
    trackers: false,
    alerts: false,
    gmail: false,
    autoPaySettings: false,
    autoPayMandates: false,
    mobileRecharges: false,
    paymentOffers: false,
    khaasPalItems: false,
    activities: false,
  });
  const syncedSmartTxnIdsRef = useRef<Set<string>>(new Set());
  const syncedTrackerIdsRef = useRef<Set<string>>(new Set());
  const syncedAlertIdsRef = useRef<Set<string>>(new Set());
  const syncedGmailIdsRef = useRef<Set<string>>(new Set());
  const syncedAutoPayMandateIdsRef = useRef<Set<string>>(new Set());
  const syncedMobileRechargeIdsRef = useRef<Set<string>>(new Set());
  const syncedPaymentOfferIdsRef = useRef<Set<string>>(new Set());
  const syncedKhaasPalIdsRef = useRef<Set<string>>(new Set());
  const syncedActivityIdsRef = useRef<Set<string>>(new Set());

  const latestSyncSnapshotRef = useRef({
    language,
    speechRate,
    autoSpeak,
    hiddenFeatureIds,
    hiddenOfferIds,
    readNewsletterIds,
    pinnedHomeMessageId,
    savedMessageIds,
    manualSpamMessageIds,
    restoredNonSpamMessageIds,
    deletedMessageIds,
    audioDigestPrefs,
    audioPlayedIds,
    smartExpenseState,
    customTrackers,
    watchAlerts,
    gmailAccounts,
    autoPaySettings,
    dismissedFinanceReminderKeys,
    storedAutoPayMandates,
    storedMobileRecharges,
    storedPaymentOffers,
    storedKhaasPalItems,
    storedUserActivities,
  });
  latestSyncSnapshotRef.current = {
    language,
    speechRate,
    autoSpeak,
    hiddenFeatureIds,
    hiddenOfferIds,
    readNewsletterIds,
    pinnedHomeMessageId,
    savedMessageIds,
    manualSpamMessageIds,
    restoredNonSpamMessageIds,
    deletedMessageIds,
    audioDigestPrefs,
    audioPlayedIds,
    smartExpenseState,
    customTrackers,
    watchAlerts,
    gmailAccounts,
    autoPaySettings,
    dismissedFinanceReminderKeys,
    storedAutoPayMandates,
    storedMobileRecharges,
    storedPaymentOffers,
    storedKhaasPalItems,
    storedUserActivities,
  };

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.prefs ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void saveUserPreferencesToFirestore(uid, {
        language,
        speechRate,
        autoSpeak,
        hiddenFeatureIds,
        hiddenOfferIds,
        readNewsletterIds,
        pinnedHomeMessageId,
        savedMessageIds,
        manualSpamMessageIds,
        restoredNonSpamMessageIds,
        deletedMessageIds,
        audioDigestPrefs,
        audioPlayedIds,
      }).catch((err) => {
        console.error('Failed to sync preferences to Firestore:', err);
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    language,
    speechRate,
    autoSpeak,
    hiddenFeatureIds,
    hiddenOfferIds,
    readNewsletterIds,
    pinnedHomeMessageId,
    savedMessageIds,
    manualSpamMessageIds,
    restoredNonSpamMessageIds,
    deletedMessageIds,
    audioDigestPrefs,
    audioPlayedIds,
  ]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.smartCfg ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void saveSmartExpenseConfigToFirestore(uid, {
      enabledApps: smartExpenseState.enabledApps,
      trackingPaused: smartExpenseState.trackingPaused,
      consentAccepted: smartExpenseState.consentAccepted,
    }).catch((err) => {
      console.error('Failed to sync smart expense config to Firestore:', err);
    });
  }, [
    smartExpenseState.enabledApps,
    smartExpenseState.trackingPaused,
    smartExpenseState.consentAccepted,
  ]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.smartTxns ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void syncSmartExpensesToFirestore(
      uid,
      smartExpenseState.transactions,
      syncedSmartTxnIdsRef.current
    )
      .then((nextIds) => {
        syncedSmartTxnIdsRef.current = nextIds;
      })
      .catch((err) => {
        console.error('Failed to sync smart expenses to Firestore:', err);
      });
  }, [smartExpenseState.transactions]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.trackers ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void syncCustomTrackersToFirestore(uid, customTrackers, syncedTrackerIdsRef.current)
      .then((nextIds) => {
        syncedTrackerIdsRef.current = nextIds;
      })
      .catch((err) => {
        console.error('Failed to sync custom trackers to Firestore:', err);
      });
  }, [customTrackers]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.alerts ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void syncWatchAlertsToFirestore(uid, watchAlerts, syncedAlertIdsRef.current)
      .then((nextIds) => {
        syncedAlertIdsRef.current = nextIds;
      })
      .catch((err) => {
        console.error('Failed to sync watch alerts to Firestore:', err);
      });
  }, [watchAlerts]);

  const gmailMetadataSignature = useMemo(
    () =>
      JSON.stringify(
        gmailAccounts.map((a) => ({
          id: a.id,
          email: a.email,
          displayName: a.displayName,
          slotName: a.slotName,
          emailCount: a.emailCount,
          newsletterCount: a.newsletterCount,
          lastSyncedAtIso: a.lastSyncedAtIso,
          lastSyncedLabel: a.lastSyncedLabel,
          connectedAtIso: a.connectedAtIso,
        }))
      ),
    [gmailAccounts]
  );

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.gmail ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void syncGmailAccountsToFirestore(uid, gmailAccountsRef.current, syncedGmailIdsRef.current)
      .then((nextIds) => {
        syncedGmailIdsRef.current = nextIds;
      })
      .catch((err) => {
        console.error('Failed to sync Gmail accounts to Firestore:', err);
      });
  }, [gmailMetadataSignature]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.autoPaySettings ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void saveAutoPaySettingsToFirestore(uid, {
        settings: autoPaySettings,
        dismissedReminderKeys: dismissedFinanceReminderKeys,
      }).catch((err) => {
        console.error('Failed to sync AutoPay settings to Firestore:', err);
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [autoPaySettings, dismissedFinanceReminderKeys]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.autoPayMandates ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void syncAutoPayMandatesToFirestore(
      uid,
      storedAutoPayMandates,
      syncedAutoPayMandateIdsRef.current
    )
      .then((nextIds) => {
        syncedAutoPayMandateIdsRef.current = nextIds;
      })
      .catch((err) => {
        console.error('Failed to sync AutoPay mandates to Firestore:', err);
      });
  }, [storedAutoPayMandates]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.mobileRecharges ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void syncMobileRechargesToFirestore(
      uid,
      storedMobileRecharges,
      syncedMobileRechargeIdsRef.current
    )
      .then((nextIds) => {
        syncedMobileRechargeIdsRef.current = nextIds;
      })
      .catch((err) => {
        console.error('Failed to sync Mobile Recharges to Firestore:', err);
      });
  }, [storedMobileRecharges]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.paymentOffers ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void syncPaymentOffersToFirestore(
      uid,
      storedPaymentOffers,
      syncedPaymentOfferIdsRef.current
    )
      .then((nextIds) => {
        syncedPaymentOfferIdsRef.current = nextIds;
      })
      .catch((err) => {
        console.error('Failed to sync Payment Offers to Firestore:', err);
      });
  }, [storedPaymentOffers]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.khaasPalItems ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void syncKhaasPalItemsToFirestore(
      uid,
      storedKhaasPalItems,
      syncedKhaasPalIdsRef.current
    )
      .then((nextIds) => {
        syncedKhaasPalIdsRef.current = nextIds;
      })
      .catch((err) => {
        console.error('Failed to sync Khaas Pal items to Firestore:', err);
      });
  }, [storedKhaasPalItems]);

  useEffect(() => {
    const uid = firebaseUidRef.current;
    if (
      isApplyingFirestoreSnapshotRef.current ||
      !firestoreReadyRef.current.activities ||
      !isFirestoreSessionReady(uid)
    ) {
      return;
    }
    void syncUserActivitiesToFirestore(
      uid,
      storedUserActivities,
      syncedActivityIdsRef.current
    )
      .then((nextIds) => {
        syncedActivityIdsRef.current = nextIds;
      })
      .catch((err) => {
        console.error('Failed to sync activities to Firestore:', err);
      });
  }, [storedUserActivities]);

  useEffect(() => {
    const unsubscribeStandalone = subscribeStandaloneSpeechStart(() => {
      if (digestStatusRef.current === 'playing') {
        digestCancelSpeechRef.current = null;
        setDigestStatus('paused');
      }
    });

    const teardownFirestoreListeners = () => {
      firestoreUnsubsRef.current.forEach((unsub) => unsub());
      firestoreUnsubsRef.current = [];
      firestoreReadyRef.current = {
        prefs: false,
        smartCfg: false,
        smartTxns: false,
        trackers: false,
        alerts: false,
        gmail: false,
        autoPaySettings: false,
        autoPayMandates: false,
        mobileRecharges: false,
        paymentOffers: false,
        khaasPalItems: false,
        activities: false,
      };
      syncedSmartTxnIdsRef.current = new Set();
      syncedTrackerIdsRef.current = new Set();
      syncedAlertIdsRef.current = new Set();
      syncedGmailIdsRef.current = new Set();
      syncedAutoPayMandateIdsRef.current = new Set();
      syncedMobileRechargeIdsRef.current = new Set();
      syncedPaymentOfferIdsRef.current = new Set();
      syncedKhaasPalIdsRef.current = new Set();
      syncedActivityIdsRef.current = new Set();
    };

    const hydrateBackendSession = async (options?: { autoSyncConnected?: boolean }) => {
      try {
        const [cfg, sess] = await Promise.all([
          fetchAuthConfigStatus().catch(() => null),
          fetchAuthSession(),
        ]);
        if (cfg) {
          setAuthConfig(cfg);
        }
        setSessionInfo(sess);
        setMobileVerification(sess.mobileVerification ?? null);

        if (sess.authenticated && sess.user) {
          setSessionBannerDismissed(false);
          setGmailDemoSimulated(false);
          if (!firebaseUidRef.current) {
            applyUserScopeChange(getUserStorageScope(sess.user.id, sess.user.email));
          }
          setGmailAccounts((prev) => {
            const legacy = prev.filter((acc) => acc.slotName !== 'oauth_backend');
            const prevBackendById = new Map(
              prev.filter((acc) => acc.slotName === 'oauth_backend').map((acc) => [acc.id, acc])
            );
            const mergedBackend = sess.gmailAccounts.map((remote) => {
              const existing = prevBackendById.get(remote.id);
              return existing
                ? {
                    ...remote,
                    isLoading: existing.isLoading,
                    error: remote.error ?? existing.error,
                  }
                : remote;
            });
            return [...mergedBackend, ...legacy];
          });

          if (options?.autoSyncConnected) {
            for (const acc of sess.gmailAccounts) {
              if (acc.status === 'connected') {
                void syncBackendAccount(acc.id).catch(() => {
                  // Individual account status updated inside syncBackendAccount
                });
              }
            }
          }
        } else {
          if (!firebaseUidRef.current) {
            applyUserScopeChange('guest');
          }
          setGmailAccounts((prev) => prev.filter((acc) => acc.slotName !== 'oauth_backend'));
        }
      } catch {
        // Keep app usable offline/if session check fails transiently
      }
    };

    void hydrateBackendSession({ autoSyncConnected: true });

    const unsubscribeUser = subscribeAuthUser(({ uid, email, emailVerified, user }) => {
      const backendUser = sessionInfoRef.current?.authenticated
        ? sessionInfoRef.current.user
        : null;
      const nextScope = uid
        ? getUserStorageScope(uid, email)
        : backendUser
          ? getUserStorageScope(backendUser.id, backendUser.email)
          : 'guest';
      applyUserScopeChange(nextScope);

      teardownFirestoreListeners();

      if (!uid || !emailVerified || !user || !isFirestoreSessionReady(uid)) {
        firebaseUidRef.current = null;
        return;
      }

      firebaseUidRef.current = uid;
      void syncUserPrivateProfile(user).catch((err) => {
        console.error('Failed to sync private profile:', err);
      });

      const unsubPrefs = subscribeUserPreferences(uid, {
        onExists: (remote) => {
          isApplyingFirestoreSnapshotRef.current = true;
          firestoreReadyRef.current.prefs = true;
          setLanguage(remote.language);
          setSpeechRate(remote.speechRate);
          setAutoSpeak(remote.autoSpeak);
          setHiddenFeatureIds(remote.hiddenFeatureIds);
          saveHiddenFeaturesForUser(nextScope, remote.hiddenFeatureIds);
          setHiddenOfferIds(remote.hiddenOfferIds);
          saveHiddenOfferIdsForUser(nextScope, remote.hiddenOfferIds);
          setReadNewsletterIds(remote.readNewsletterIds);
          saveReadNewsletterIdsForUser(nextScope, remote.readNewsletterIds);
          setPinnedHomeMessageId(remote.pinnedHomeMessageId);
          savePinnedHomeMessageIdForUser(nextScope, remote.pinnedHomeMessageId);
          const nextSavedMessageIds = Array.isArray(remote.savedMessageIds) ? remote.savedMessageIds : [];
          const nextManualSpamMessageIds = Array.isArray(remote.manualSpamMessageIds) ? remote.manualSpamMessageIds : [];
          const nextRestoredNonSpamMessageIds = Array.isArray(remote.restoredNonSpamMessageIds)
            ? remote.restoredNonSpamMessageIds
            : [];
          const nextDeletedMessageIds = Array.isArray(remote.deletedMessageIds) ? remote.deletedMessageIds : [];
          setSavedMessageIds(nextSavedMessageIds);
          saveSavedMessageIdsForUser(nextScope, nextSavedMessageIds);
          setManualSpamMessageIds(nextManualSpamMessageIds);
          saveManualSpamIdsForUser(nextScope, nextManualSpamMessageIds);
          setRestoredNonSpamMessageIds(nextRestoredNonSpamMessageIds);
          saveRestoredNonSpamIdsForUser(nextScope, nextRestoredNonSpamMessageIds);
          setDeletedMessageIds(nextDeletedMessageIds);
          saveDeletedMessageIdsForUser(nextScope, nextDeletedMessageIds);
          setAudioDigestPrefs(remote.audioDigestPrefs);
          saveAudioDigestPrefsForUser(nextScope, remote.audioDigestPrefs);
          setAudioPlayedIds(remote.audioPlayedIds);
          saveAudioDigestPlayedIdsForUser(nextScope, remote.audioPlayedIds);
          queueMicrotask(() => {
            isApplyingFirestoreSnapshotRef.current = false;
          });
        },
        onMissing: () => {
          firestoreReadyRef.current.prefs = true;
          const snap = latestSyncSnapshotRef.current;
          void saveUserPreferencesToFirestore(uid, {
            language: snap.language,
            speechRate: snap.speechRate,
            autoSpeak: snap.autoSpeak,
            hiddenFeatureIds: snap.hiddenFeatureIds,
            hiddenOfferIds: snap.hiddenOfferIds,
            readNewsletterIds: snap.readNewsletterIds,
            pinnedHomeMessageId: snap.pinnedHomeMessageId,
            savedMessageIds: snap.savedMessageIds,
            manualSpamMessageIds: snap.manualSpamMessageIds,
            restoredNonSpamMessageIds: snap.restoredNonSpamMessageIds,
            deletedMessageIds: snap.deletedMessageIds,
            audioDigestPrefs: snap.audioDigestPrefs,
            audioPlayedIds: snap.audioPlayedIds,
          }).catch((err) => {
            console.error('Failed to seed preferences in Firestore:', err);
          });
        },
      });

      const unsubSmartCfg = subscribeSmartExpenseConfig(uid, {
        onExists: (cfg) => {
          isApplyingFirestoreSnapshotRef.current = true;
          firestoreReadyRef.current.smartCfg = true;
          setSmartExpenseState((prev) => {
            const next = {
              ...prev,
              enabledApps: cfg.enabledApps,
              trackingPaused: cfg.trackingPaused,
              consentAccepted: cfg.consentAccepted,
            };
            saveSmartExpenseStateForUser(nextScope, next);
            return next;
          });
          queueMicrotask(() => {
            isApplyingFirestoreSnapshotRef.current = false;
          });
        },
        onMissing: () => {
          firestoreReadyRef.current.smartCfg = true;
          const curr = latestSyncSnapshotRef.current.smartExpenseState;
          void saveSmartExpenseConfigToFirestore(uid, {
            enabledApps: curr.enabledApps,
            trackingPaused: curr.trackingPaused,
            consentAccepted: curr.consentAccepted,
          }).catch((err) => {
            console.error('Failed to seed smart expense config in Firestore:', err);
          });
        },
      });

      const unsubSmartTxns = subscribeSmartExpenses(uid, (remoteTxns) => {
        const wasReady = firestoreReadyRef.current.smartTxns;
        firestoreReadyRef.current.smartTxns = true;
        if (!wasReady && remoteTxns.length === 0) {
          const localTxns = latestSyncSnapshotRef.current.smartExpenseState.transactions;
          if (localTxns.length > 0) {
            void syncSmartExpensesToFirestore(uid, localTxns, syncedSmartTxnIdsRef.current)
              .then((nextIds) => {
                syncedSmartTxnIdsRef.current = nextIds;
              })
              .catch((err) => {
                console.error('Failed to seed smart expenses in Firestore:', err);
              });
            return;
          }
        }
        syncedSmartTxnIdsRef.current = new Set(remoteTxns.map((t) => t.id));
        isApplyingFirestoreSnapshotRef.current = true;
        setSmartExpenseState((prev) => {
          const next = { ...prev, transactions: remoteTxns };
          saveSmartExpenseStateForUser(nextScope, next);
          return next;
        });
        queueMicrotask(() => {
          isApplyingFirestoreSnapshotRef.current = false;
        });
      });

      const unsubTrackers = subscribeCustomTrackers(uid, (remoteTrackers) => {
        const wasReady = firestoreReadyRef.current.trackers;
        firestoreReadyRef.current.trackers = true;
        if (!wasReady && remoteTrackers.length === 0) {
          const localTrackers = latestSyncSnapshotRef.current.customTrackers;
          if (localTrackers.length > 0) {
            void syncCustomTrackersToFirestore(uid, localTrackers, syncedTrackerIdsRef.current)
              .then((nextIds) => {
                syncedTrackerIdsRef.current = nextIds;
              })
              .catch((err) => {
                console.error('Failed to seed custom trackers in Firestore:', err);
              });
            return;
          }
        }
        syncedTrackerIdsRef.current = new Set(remoteTrackers.map((t) => t.id));
        isApplyingFirestoreSnapshotRef.current = true;
        setCustomTrackers(remoteTrackers);
        queueMicrotask(() => {
          isApplyingFirestoreSnapshotRef.current = false;
        });
      });

      const unsubAlerts = subscribeWatchAlerts(uid, (remoteAlerts) => {
        const wasReady = firestoreReadyRef.current.alerts;
        firestoreReadyRef.current.alerts = true;
        if (!wasReady && remoteAlerts.length === 0) {
          const localAlerts = latestSyncSnapshotRef.current.watchAlerts;
          if (localAlerts.length > 0) {
            void syncWatchAlertsToFirestore(uid, localAlerts, syncedAlertIdsRef.current)
              .then((nextIds) => {
                syncedAlertIdsRef.current = nextIds;
              })
              .catch((err) => {
                console.error('Failed to seed watch alerts in Firestore:', err);
              });
            return;
          }
        }
        syncedAlertIdsRef.current = new Set(remoteAlerts.map((a) => a.id));
        isApplyingFirestoreSnapshotRef.current = true;
        setWatchAlerts(remoteAlerts);
        queueMicrotask(() => {
          isApplyingFirestoreSnapshotRef.current = false;
        });
      });

      const unsubGmail = subscribeGmailAccounts(uid, (remoteAccounts) => {
        const wasReady = firestoreReadyRef.current.gmail;
        firestoreReadyRef.current.gmail = true;
        if (!wasReady && remoteAccounts.length === 0) {
          const localAccounts = gmailAccountsRef.current;
          if (localAccounts.length > 0) {
            void syncGmailAccountsToFirestore(uid, localAccounts, syncedGmailIdsRef.current)
              .then((nextIds) => {
                syncedGmailIdsRef.current = nextIds;
              })
              .catch((err) => {
                console.error('Failed to seed Gmail accounts in Firestore:', err);
              });
            return;
          }
        }
        syncedGmailIdsRef.current = new Set(remoteAccounts.map((a) => a.id));
        isApplyingFirestoreSnapshotRef.current = true;
        setGmailAccounts((prev) => {
          const prevById = new Map(prev.map((p) => [p.id, p]));
          const merged = remoteAccounts.map((rem) => {
            const existing = prevById.get(rem.id);
            if (existing && (existing.status === 'connected' || existing.isLoading)) {
              return {
                ...rem,
                status: existing.status,
                isLoading: existing.isLoading,
                error: existing.error,
                emailCount: Math.max(rem.emailCount, existing.emailCount),
                newsletterCount: Math.max(rem.newsletterCount, existing.newsletterCount),
              };
            }
            return rem;
          });
          for (const localAcc of prev) {
            if (!merged.some((m) => m.id === localAcc.id) && localAcc.status === 'connected') {
              merged.push(localAcc);
            }
          }
          return merged;
        });
        queueMicrotask(() => {
          isApplyingFirestoreSnapshotRef.current = false;
        });
      });

      const unsubAutoPaySettings = subscribeAutoPaySettings(uid, {
        onExists: (remote) => {
          const wasReady = firestoreReadyRef.current.autoPaySettings;
          isApplyingFirestoreSnapshotRef.current = true;
          firestoreReadyRef.current.autoPaySettings = true;
          setAutoPaySettings(remote.settings);
          saveAutoPaySettingsForUser(nextScope, remote.settings);

          const mutationInFlight =
            dismissingReminderKeysRef.current.size > 0 ||
            restoringReminderKeysRef.current.size > 0 ||
            Date.now() - lastFinanceDismissMutationAtRef.current < 1500;

          if (!mutationInFlight) {
            const localDismissed = loadDismissedFinanceReminderKeysForUser(nextScope);
            const nextDismissed = wasReady
              ? remote.dismissedReminderKeys.filter(
                  (k) => !restoringReminderKeysRef.current.has(k)
                )
              : Array.from(
                  new Set([...localDismissed, ...remote.dismissedReminderKeys])
                )
                  .filter((k) => !restoringReminderKeysRef.current.has(k))
                  .slice(0, 200);
            setDismissedFinanceReminderKeys(nextDismissed);
            saveDismissedFinanceReminderKeysForUser(nextScope, nextDismissed);
            if (!wasReady && nextDismissed.length > remote.dismissedReminderKeys.length) {
              void saveAutoPaySettingsToFirestore(uid, {
                settings: remote.settings,
                dismissedReminderKeys: nextDismissed,
              }).catch((err) => {
                console.error('Failed to merge dismissed reminders to Firestore:', err);
              });
            }
          }
          queueMicrotask(() => {
            isApplyingFirestoreSnapshotRef.current = false;
          });
        },
        onMissing: () => {
          firestoreReadyRef.current.autoPaySettings = true;
          const snap = latestSyncSnapshotRef.current;
          void saveAutoPaySettingsToFirestore(uid, {
            settings: snap.autoPaySettings,
            dismissedReminderKeys: snap.dismissedFinanceReminderKeys,
          }).catch((err) => {
            console.error('Failed to seed AutoPay settings in Firestore:', err);
          });
        },
      });

      const unsubAutoPayMandates = subscribeAutoPayMandates(uid, (remoteMandates) => {
        const wasReady = firestoreReadyRef.current.autoPayMandates;
        firestoreReadyRef.current.autoPayMandates = true;
        if (!wasReady && remoteMandates.length === 0) {
          const localMandates = latestSyncSnapshotRef.current.storedAutoPayMandates;
          if (localMandates.length > 0) {
            void syncAutoPayMandatesToFirestore(
              uid,
              localMandates,
              syncedAutoPayMandateIdsRef.current
            )
              .then((nextIds) => {
                syncedAutoPayMandateIdsRef.current = nextIds;
              })
              .catch((err) => {
                console.error('Failed to seed AutoPay mandates in Firestore:', err);
              });
            return;
          }
        }
        syncedAutoPayMandateIdsRef.current = new Set(remoteMandates.map((m) => m.id));
        isApplyingFirestoreSnapshotRef.current = true;
        setStoredAutoPayMandates((prev) => {
          const merged = mergeStoredAndExtractedMandates(prev, remoteMandates);
          saveStoredAutoPayMandatesForUser(nextScope, merged);
          return merged;
        });
        queueMicrotask(() => {
          isApplyingFirestoreSnapshotRef.current = false;
        });
      });

      const unsubMobileRecharges = subscribeMobileRecharges(uid, (remoteRecharges) => {
        const wasReady = firestoreReadyRef.current.mobileRecharges;
        firestoreReadyRef.current.mobileRecharges = true;
        if (!wasReady && remoteRecharges.length === 0) {
          const localRecharges = latestSyncSnapshotRef.current.storedMobileRecharges;
          if (localRecharges.length > 0) {
            void syncMobileRechargesToFirestore(
              uid,
              localRecharges,
              syncedMobileRechargeIdsRef.current
            )
              .then((nextIds) => {
                syncedMobileRechargeIdsRef.current = nextIds;
              })
              .catch((err) => {
                console.error('Failed to seed Mobile Recharges in Firestore:', err);
              });
            return;
          }
        }
        syncedMobileRechargeIdsRef.current = new Set(remoteRecharges.map((r) => r.id));
        isApplyingFirestoreSnapshotRef.current = true;
        setStoredMobileRecharges((prev) => {
          const merged = mergeStoredAndExtractedRecharges(prev, remoteRecharges);
          saveStoredMobileRechargesForUser(nextScope, merged);
          return merged;
        });
        queueMicrotask(() => {
          isApplyingFirestoreSnapshotRef.current = false;
        });
      });

      const unsubPaymentOffers = subscribePaymentOffers(uid, (remoteOffers) => {
        const wasReady = firestoreReadyRef.current.paymentOffers;
        firestoreReadyRef.current.paymentOffers = true;
        if (!wasReady && remoteOffers.length === 0) {
          const localOffers = latestSyncSnapshotRef.current.storedPaymentOffers;
          if (localOffers.length > 0) {
            void syncPaymentOffersToFirestore(
              uid,
              localOffers,
              syncedPaymentOfferIdsRef.current
            )
              .then((nextIds) => {
                syncedPaymentOfferIdsRef.current = nextIds;
              })
              .catch((err) => {
                console.error('Failed to seed Payment Offers in Firestore:', err);
              });
            return;
          }
        }
        syncedPaymentOfferIdsRef.current = new Set(remoteOffers.map((o) => o.id));
        isApplyingFirestoreSnapshotRef.current = true;
        setStoredPaymentOffers((prev) => {
          const merged = mergeStoredAndExtractedPaymentOffers(prev, remoteOffers);
          saveStoredPaymentOffersForUser(nextScope, merged);
          return merged;
        });
        queueMicrotask(() => {
          isApplyingFirestoreSnapshotRef.current = false;
        });
      });

      const unsubKhaasPal = subscribeKhaasPalItems(uid, (remoteItems) => {
        const wasReady = firestoreReadyRef.current.khaasPalItems;
        firestoreReadyRef.current.khaasPalItems = true;
        if (!wasReady && remoteItems.length === 0) {
          const localItems = latestSyncSnapshotRef.current.storedKhaasPalItems;
          if (localItems.length > 0) {
            void syncKhaasPalItemsToFirestore(
              uid,
              localItems,
              syncedKhaasPalIdsRef.current
            )
              .then((nextIds) => {
                syncedKhaasPalIdsRef.current = nextIds;
              })
              .catch((err) => {
                console.error('Failed to seed Khaas Pal items in Firestore:', err);
              });
            return;
          }
        }
        syncedKhaasPalIdsRef.current = new Set(remoteItems.map((item) => item.id));
        isApplyingFirestoreSnapshotRef.current = true;
        setStoredKhaasPalItems((prev) => {
          const merged = mergeKhaasPalInvitations(prev, remoteItems);
          saveKhaasPalItemsForUser(nextScope, merged);
          return merged;
        });
        queueMicrotask(() => {
          isApplyingFirestoreSnapshotRef.current = false;
        });
      });

      const unsubActivities = subscribeUserActivities(uid, (remoteActivities) => {
        const wasReady = firestoreReadyRef.current.activities;
        firestoreReadyRef.current.activities = true;
        if (!wasReady && remoteActivities.length === 0) {
          const localItems = latestSyncSnapshotRef.current.storedUserActivities;
          if (localItems.length > 0) {
            void syncUserActivitiesToFirestore(uid, localItems, syncedActivityIdsRef.current)
              .then((nextIds) => {
                syncedActivityIdsRef.current = nextIds;
              })
              .catch((err) => {
                console.error('Failed to seed activities in Firestore:', err);
              });
            return;
          }
        }
        syncedActivityIdsRef.current = new Set(remoteActivities.map((item) => item.id));
        isApplyingFirestoreSnapshotRef.current = true;
        setStoredUserActivities((prev) => {
          const byId = new Map<string, ActivityRecord>();
          for (const item of prev) byId.set(item.id, item);
          for (const rem of remoteActivities) {
            const existing = byId.get(rem.id);
            if (!existing || rem.updatedAt >= existing.updatedAt) {
              byId.set(rem.id, rem);
            }
          }
          const merged = Array.from(byId.values());
          saveUserActivitiesForUser(nextScope, merged);
          return merged;
        });
        queueMicrotask(() => {
          isApplyingFirestoreSnapshotRef.current = false;
        });
      });

      firestoreUnsubsRef.current = [
        unsubPrefs,
        unsubSmartCfg,
        unsubSmartTxns,
        unsubTrackers,
        unsubAlerts,
        unsubGmail,
        unsubAutoPaySettings,
        unsubAutoPayMandates,
        unsubMobileRecharges,
        unsubPaymentOffers,
        unsubKhaasPal,
        unsubActivities,
      ];
    });

    // Hydrate backend SQLite AutoPay, Recharge & Payment Offers vault across reloads
    void fetchBackendFinanceState().then((remote) => {
      backendFinanceHydratedRef.current = true;
      if (!remote) return;
      const scope = userScopeRef.current;
      const defaultSettings = getDefaultAutoPaySettings();
      if (
        remote.autoPaySettings &&
        (remote.autoPaySettings.daysBefore !== defaultSettings.daysBefore ||
          remote.autoPaySettings.preset !== defaultSettings.preset)
      ) {
        setAutoPaySettings(remote.autoPaySettings);
        saveAutoPaySettingsForUser(scope, remote.autoPaySettings);
      }
      if (remote.dismissedReminderKeys.length > 0) {
        setDismissedFinanceReminderKeys((prev) => {
          const remoteFiltered = remote.dismissedReminderKeys.filter(
            (k) => !restoringReminderKeysRef.current.has(k)
          );
          const next = Array.from(new Set([...prev, ...remoteFiltered])).slice(0, 200);
          saveDismissedFinanceReminderKeysForUser(scope, next);
          return next;
        });
      }
      if (remote.autoPayMandates.length > 0) {
        setStoredAutoPayMandates((prev) => {
          const next = mergeStoredAndExtractedMandates(prev, remote.autoPayMandates);
          saveStoredAutoPayMandatesForUser(scope, next);
          return next;
        });
      }
      if (remote.mobileRecharges.length > 0) {
        setStoredMobileRecharges((prev) => {
          const next = mergeStoredAndExtractedRecharges(prev, remote.mobileRecharges);
          saveStoredMobileRechargesForUser(scope, next);
          return next;
        });
      }
      if (Array.isArray(remote.paymentOffers) && remote.paymentOffers.length > 0) {
        setStoredPaymentOffers((prev) => {
          const next = mergeStoredAndExtractedPaymentOffers(prev, remote.paymentOffers);
          saveStoredPaymentOffersForUser(scope, next);
          return next;
        });
      }
    });

    // Hydrate Khaas Pal invitations from backend and resolve any ?invite= deep link
    void fetchBackendKhaasPalInvitations().then((remoteItems) => {
      if (remoteItems.length > 0) {
        const scope = userScopeRef.current;
        setStoredKhaasPalItems((prev) => {
          const next = mergeKhaasPalInvitations(prev, remoteItems);
          saveKhaasPalItemsForUser(scope, next);
          return next;
        });
      }
    });

    const inviteCode = extractInviteCodeFromLocation();
    if (inviteCode) {
      const localDemoMatch = DEMO_KHAAS_PAL_INVITATIONS.find(
        (d) => d.shareCode === inviteCode || d.id === inviteCode
      );
      if (localDemoMatch) {
        setSharedModalInvitation(localDemoMatch);
      }
      void fetchSharedKhaasPalByCode(inviteCode).then((sharedInv) => {
        if (sharedInv) {
          setSharedModalInvitation(sharedInv);
        }
      });
    }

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
      teardownFirestoreListeners();
      unsubscribe();
      digestCancelSpeechRef.current?.();
      stopDigestSpeech();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setFeedbackToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setFeedbackToast(null);
    }, 2800);
  }, []);

  // Active messages combine live Gmail (if connected) + simulated incoming SMS + Demo SMS/Email
  const activeMessages = useMemo(() => {
    const demoFiltered = DEMO_MESSAGES.filter((m) => {
      if (m.channel === 'Demo SMS' && smsMode === 'disconnected') return false;
      return true;
    });
    const simFiltered = smsMode === 'disconnected' ? [] : simulatedSmsMessages;
    return [...liveGmailMessages, ...simFiltered, ...demoFiltered];
  }, [liveGmailMessages, simulatedSmsMessages, smsMode]);

  const savedIdSet = useMemo(() => new Set(savedMessageIds), [savedMessageIds]);
  const manualSpamIdSet = useMemo(
    () => new Set(manualSpamMessageIds),
    [manualSpamMessageIds]
  );
  const restoredNonSpamIdSet = useMemo(
    () => new Set(restoredNonSpamMessageIds),
    [restoredNonSpamMessageIds]
  );
  const deletedIdSet = useMemo(() => new Set(deletedMessageIds), [deletedMessageIds]);

  const nonDeletedMessages = useMemo(
    () => activeMessages.filter((m) => !deletedIdSet.has(m.id)),
    [activeMessages, deletedIdSet]
  );

  const { mereMessages, spamEntries, spamClassificationById } = useMemo(() => {
    const mere: VaaniMessage[] = [];
    const spam: Array<{ message: VaaniMessage; classification: SpamClassificationResult }> =
      [];
    const classMap = new Map<string, SpamClassificationResult>();
    const options = {
      manualSpamIds: manualSpamIdSet,
      restoredNonSpamIds: restoredNonSpamIdSet,
    };

    for (const msg of nonDeletedMessages) {
      const res = classifyMessageSpam(msg, options);
      classMap.set(msg.id, res);
      if (res.isSpam) {
        spam.push({ message: msg, classification: res });
      } else {
        mere.push(msg);
      }
    }

    return {
      mereMessages: mere,
      spamEntries: spam,
      spamClassificationById: classMap,
    };
  }, [nonDeletedMessages, manualSpamIdSet, restoredNonSpamIdSet]);

  const savedMessages = useMemo(
    () => mereMessages.filter((m) => savedIdSet.has(m.id)),
    [mereMessages, savedIdSet]
  );

  const combinedGmailEmails = useMemo(() => {
    const merged: GmailEmailItem[] = [];
    const seen = new Set<string>();

    if (gmailMode === 'oauth_live') {
      for (const acc of gmailAccounts) {
        const list = gmailInboxByAccount[acc.id]?.emails ?? [];
        for (const em of list) {
          if (!seen.has(em.id)) {
            seen.add(em.id);
            merged.push(em);
          }
        }
      }
      const activeAccIds = new Set(gmailAccounts.map((a) => a.id));
      for (const id of savedMessageIds) {
        const snap = savedGmailSnapshots[id];
        if (snap && !snap.isDemo && activeAccIds.has(snap.accountId) && !seen.has(snap.id)) {
          seen.add(snap.id);
          merged.push(snap);
        }
      }
    } else if (gmailMode === 'demo_simulated') {
      for (const em of demoGmailEmails) {
        if (!seen.has(em.id)) {
          seen.add(em.id);
          merged.push(em);
        }
      }
      for (const id of savedMessageIds) {
        const snap = savedGmailSnapshots[id];
        if (snap && snap.isDemo && !seen.has(snap.id)) {
          seen.add(snap.id);
          merged.push(snap);
        }
      }
    }

    return merged.sort((a, b) => b.receivedAtMs - a.receivedAtMs);
  }, [
    gmailMode,
    gmailAccounts,
    gmailInboxByAccount,
    demoGmailEmails,
    savedMessageIds,
    savedGmailSnapshots,
  ]);

  const gmailUnreadCount = useMemo(
    () => combinedGmailEmails.filter((em) => em.isUnread).length,
    [combinedGmailEmails]
  );

  const { gmailSyncLoading, gmailLoadingMore, gmailHasMorePages, gmailSyncError } =
    useMemo(() => {
      if (gmailMode !== 'oauth_live') {
        return {
          gmailSyncLoading: false,
          gmailLoadingMore: false,
          gmailHasMorePages: false,
          gmailSyncError: null as string | null,
        };
      }
      const targetAccounts =
        selectedGmailAccountFilter === 'all'
          ? gmailAccounts
          : gmailAccounts.filter((a) => a.id === selectedGmailAccountFilter);

      let loading = false;
      let loadingMore = false;
      let hasMore = false;
      let error: string | null = null;

      for (const acc of targetAccounts) {
        const box = gmailInboxByAccount[acc.id];
        if (acc.isLoading || box?.loading) loading = true;
        if (box?.loadingMore) loadingMore = true;
        if (box?.nextPageToken) hasMore = true;
        if (!error && (box?.error || acc.error)) {
          error = box?.error || acc.error || null;
        }
      }

      return {
        gmailSyncLoading: loading,
        gmailLoadingMore: loadingMore,
        gmailHasMorePages: hasMore,
        gmailSyncError: error,
      };
    }, [gmailMode, gmailAccounts, gmailInboxByAccount, selectedGmailAccountFilter]);

  const paymentTransactions = useMemo(
    () => extractPaymentTransactions(mereMessages, smsMode),
    [mereMessages, smsMode]
  );

  const extractedFinance = useMemo(
    () =>
      extractAutoPayAndRechargeRecords({
        messages: mereMessages,
        smsMode,
        demoPaymentSms: DEMO_PAYMENT_SMS,
        smartTransactions: smartExpenseState.transactions,
        ingestedMessages: ingestedFinanceMessages,
      }),
    [mereMessages, smsMode, smartExpenseState.transactions, ingestedFinanceMessages]
  );

  const autoPayMandates = useMemo(
    () => mergeStoredAndExtractedMandates(storedAutoPayMandates, extractedFinance.autoPayMandates),
    [storedAutoPayMandates, extractedFinance.autoPayMandates]
  );

  const mobileRecharges = useMemo(
    () => mergeStoredAndExtractedRecharges(storedMobileRecharges, extractedFinance.mobileRecharges),
    [storedMobileRecharges, extractedFinance.mobileRecharges]
  );

  const extractedPaymentOffers = useMemo(
    () =>
      extractPaymentOffers({
        messages: mereMessages,
        smsMode,
        demoOfferMessages: DEMO_CASHBACK_OFFER_MESSAGES,
        smartTransactions: smartExpenseState.transactions,
        ingestedMessages: ingestedFinanceMessages,
      }),
    [mereMessages, smsMode, smartExpenseState.transactions, ingestedFinanceMessages]
  );

  const paymentOffers = useMemo(
    () => mergeStoredAndExtractedPaymentOffers(storedPaymentOffers, extractedPaymentOffers),
    [storedPaymentOffers, extractedPaymentOffers]
  );

  const financeReminders = useMemo(
    () =>
      computeFinanceReminders({
        autoPayMandates,
        mobileRecharges,
        settings: autoPaySettings,
        dismissedKeys: dismissedFinanceReminderKeys,
      }),
    [autoPayMandates, mobileRecharges, autoPaySettings, dismissedFinanceReminderKeys]
  );

  const allFinanceReminders = useMemo(
    () =>
      computeFinanceReminders({
        autoPayMandates,
        mobileRecharges,
        settings: autoPaySettings,
        dismissedKeys: dismissedFinanceReminderKeys,
        includeDismissed: true,
      }),
    [autoPayMandates, mobileRecharges, autoPaySettings, dismissedFinanceReminderKeys]
  );

  // My Activities: 6 sample demonstration items + auto-detected connected message tasks + stored manual/edited items
  const demoActivities = useMemo(() => buildDemoActivities(getLocalTodayIso()), []);

  const detectedActivitiesFromMessages = useMemo(
    () =>
      extractActivitiesFromMessages({
        messages: nonDeletedMessages,
        gmailEmails: combinedGmailEmails,
        includeDemoMessages: false,
      }),
    [nonDeletedMessages, combinedGmailEmails]
  );

  const allMergedActivities = useMemo(
    () =>
      mergeActivities({
        demoActivities,
        storedActivities: storedUserActivities,
        detectedActivities: detectedActivitiesFromMessages,
      }),
    [demoActivities, storedUserActivities, detectedActivitiesFromMessages]
  );

  const activityReminders = useMemo(
    () =>
      computeActivityReminders({
        activities: allMergedActivities,
        dismissedKeys: dismissedActivityReminderKeys,
      }),
    [allMergedActivities, dismissedActivityReminderKeys]
  );

  const { reminderByMessageId, homeVisibilityByMessageId } = useMemo(() => {
    const remByMsgId = new Map<string, FinanceReminderRecord>();
    const visMap: Record<string, MessageHomeVisibilityState> = {};
    const activeMsgIdSet = new Set(mereMessages.map((m) => m.id));

    for (const rem of allFinanceReminders) {
      const linkedIds = Array.from(
        new Set(
          [...(rem.relatedMessageIds ?? []), rem.sourceMessageId].filter(
            (id): id is string => typeof id === 'string' && activeMsgIdSet.has(id)
          )
        )
      );
      if (linkedIds.length === 0) continue;

      let primaryId = linkedIds[0];
      if (rem.reminderType === 'recharge') {
        const expiryMsg = linkedIds.find((id) => {
          const msg = mereMessages.find((m) => m.id === id);
          return msg ? /expir/i.test(`${msg.title} ${msg.originalText}`) : false;
        });
        if (expiryMsg) {
          primaryId = expiryMsg;
        }
      } else if (rem.sourceMessageId && activeMsgIdSet.has(rem.sourceMessageId)) {
        primaryId = rem.sourceMessageId;
      }

      const status = rem.notificationStatus === 'active' ? 'visible' : 'hidden';
      for (const msgId of linkedIds) {
        remByMsgId.set(msgId, rem);
        visMap[msgId] = {
          status,
          isPrimaryNotificationMessage: msgId === primaryId,
          label: rem.title,
        };
      }
    }

    if (pinnedHomeMessageId && activeMsgIdSet.has(pinnedHomeMessageId)) {
      visMap[pinnedHomeMessageId] = {
        status: 'visible',
        isPrimaryNotificationMessage: true,
        label:
          pinnedHomeMessageId === DEFAULT_PINNED_HOME_MESSAGE_ID
            ? 'IRCTC Train Ticket Notification'
            : 'Pinned Home Notification',
      };
    }

    if (
      pinnedHomeMessageId !== DEFAULT_PINNED_HOME_MESSAGE_ID &&
      activeMsgIdSet.has(DEFAULT_PINNED_HOME_MESSAGE_ID) &&
      !visMap[DEFAULT_PINNED_HOME_MESSAGE_ID]
    ) {
      visMap[DEFAULT_PINNED_HOME_MESSAGE_ID] = {
        status: 'hidden',
        isPrimaryNotificationMessage: true,
        label: 'IRCTC Train Ticket Notification',
      };
    }

    for (const hiddenPinId of hiddenPinnedMessageIds) {
      if (
        pinnedHomeMessageId !== hiddenPinId &&
        activeMsgIdSet.has(hiddenPinId) &&
        !visMap[hiddenPinId]
      ) {
        visMap[hiddenPinId] = {
          status: 'hidden',
          isPrimaryNotificationMessage: true,
          label: 'Home Notification',
        };
      }
    }

    return {
      reminderByMessageId: remByMsgId,
      homeVisibilityByMessageId: visMap,
    };
  }, [
    allFinanceReminders,
    mereMessages,
    pinnedHomeMessageId,
    hiddenPinnedMessageIds,
  ]);

  useEffect(() => {
    if (!backendFinanceHydratedRef.current) return;
    const sig = JSON.stringify({
      m: autoPayMandates.map((m) => `${m.id}:${m.paymentStatus}:${m.mandateStatus}:${m.nextPaymentDate}`),
      r: mobileRecharges.map((r) => `${r.id}:${r.rechargeDate}:${r.expiryDate}`),
      o: paymentOffers.map((o) => `${o.id}:${o.offerStatus}:${o.expiryDate ?? ''}`),
    });
    if (sig === lastBackendFinanceSyncSigRef.current) return;
    lastBackendFinanceSyncSigRef.current = sig;
    const timer = window.setTimeout(() => {
      void syncFinanceRecordsToBackend({
        autoPayMandates,
        mobileRecharges,
        paymentOffers,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [autoPayMandates, mobileRecharges, paymentOffers]);

  const pinnedHomeMessage = useMemo(() => {
    if (!pinnedHomeMessageId) return undefined;
    return mereMessages.find((m) => m.id === pinnedHomeMessageId);
  }, [mereMessages, pinnedHomeMessageId]);

  const applyPinnedHomeMessageId = useCallback((nextId: string | null) => {
    const scope = userScopeRef.current;
    setPinnedHomeMessageId(nextId);
    savePinnedHomeMessageIdForUser(scope, nextId);
  }, []);

  const handleToggleSaveMessage = useCallback(
    (messageId: string) => {
      const scope = userScopeRef.current;
      let added = false;
      setSavedMessageIds((prev) => {
        const exists = prev.includes(messageId);
        added = !exists;
        const next = exists
          ? prev.filter((id) => id !== messageId)
          : [messageId, ...prev].slice(0, 500);
        saveSavedMessageIdsForUser(scope, next);
        return next;
      });
      showToast(added ? 'Saved to Saved Messages.' : 'Removed from Saved Messages.');
    },
    [showToast]
  );

  const handleToggleSaveGmailEmail = useCallback(
    (email: GmailEmailItem) => {
      const scope = userScopeRef.current;
      let added = false;
      setSavedMessageIds((prev) => {
        const exists = prev.includes(email.id);
        added = !exists;
        const next = exists
          ? prev.filter((id) => id !== email.id)
          : [email.id, ...prev].slice(0, 500);
        saveSavedMessageIdsForUser(scope, next);
        return next;
      });
      setSavedGmailSnapshots((prev) => {
        const next = { ...prev };
        if (added) {
          next[email.id] = email;
        } else {
          delete next[email.id];
        }
        saveSavedGmailSnapshotsForUser(scope, next);
        return next;
      });
      showToast(added ? 'Email saved.' : 'Email removed from saved.');
    },
    [showToast]
  );

  const handleMarkAsSpam = useCallback(
    (messageId: string) => {
      const scope = userScopeRef.current;
      setRestoredNonSpamMessageIds((prev) => {
        if (!prev.includes(messageId)) return prev;
        const next = prev.filter((id) => id !== messageId);
        saveRestoredNonSpamIdsForUser(scope, next);
        return next;
      });
      setManualSpamMessageIds((prev) => {
        if (prev.includes(messageId)) return prev;
        const next = [messageId, ...prev].slice(0, 500);
        saveManualSpamIdsForUser(scope, next);
        return next;
      });
      if (pinnedHomeMessageIdRef.current === messageId) {
        applyPinnedHomeMessageId(null);
      }
      showToast('Moved to Spam Messages.');
    },
    [applyPinnedHomeMessageId, showToast]
  );

  const handleRestoreFromSpam = useCallback(
    (messageId: string) => {
      const scope = userScopeRef.current;
      setManualSpamMessageIds((prev) => {
        if (!prev.includes(messageId)) return prev;
        const next = prev.filter((id) => id !== messageId);
        saveManualSpamIdsForUser(scope, next);
        return next;
      });
      setRestoredNonSpamMessageIds((prev) => {
        if (prev.includes(messageId)) return prev;
        const next = [messageId, ...prev].slice(0, 500);
        saveRestoredNonSpamIdsForUser(scope, next);
        return next;
      });
      showToast('Restored to Mere Messages.');
    },
    [showToast]
  );

  const handleDeleteSpamPermanently = useCallback(
    (messageId: string) => {
      const scope = userScopeRef.current;
      setDeletedMessageIds((prev) => {
        if (prev.includes(messageId)) return prev;
        const next = [messageId, ...prev].slice(0, 500);
        saveDeletedMessageIdsForUser(scope, next);
        return next;
      });
      setSavedMessageIds((prev) => {
        if (!prev.includes(messageId)) return prev;
        const next = prev.filter((id) => id !== messageId);
        saveSavedMessageIdsForUser(scope, next);
        return next;
      });
      setManualSpamMessageIds((prev) => {
        if (!prev.includes(messageId)) return prev;
        const next = prev.filter((id) => id !== messageId);
        saveManualSpamIdsForUser(scope, next);
        return next;
      });
      setRestoredNonSpamMessageIds((prev) => {
        if (!prev.includes(messageId)) return prev;
        const next = prev.filter((id) => id !== messageId);
        saveRestoredNonSpamIdsForUser(scope, next);
        return next;
      });
      if (pinnedHomeMessageIdRef.current === messageId) {
        applyPinnedHomeMessageId(null);
      }
      showToast('Message permanently deleted.');
    },
    [applyPinnedHomeMessageId, showToast]
  );

  const handleToggleMessageHomeVisibility = useCallback(
    (messageId: string) => {
      const linkedReminder = reminderByMessageId.get(messageId);
      if (linkedReminder) {
        if (linkedReminder.notificationStatus === 'active') {
          void handleDismissFinanceReminder(linkedReminder);
        } else {
          void handleRestoreFinanceReminder(linkedReminder);
        }
        return;
      }

      if (pinnedHomeMessageId === messageId) {
        applyPinnedHomeMessageId(null);
        setHiddenPinnedMessageIds((prev) =>
          prev.includes(messageId) ? prev : [...prev, messageId]
        );
        showToast('Removed from Home Screen. Message stays in Mere Messages.');
      } else {
        applyPinnedHomeMessageId(messageId);
        setHiddenPinnedMessageIds((prev) => prev.filter((id) => id !== messageId));
        showToast('Notification restored to Home Screen.');
      }
    },
    [
      reminderByMessageId,
      handleDismissFinanceReminder,
      handleRestoreFinanceReminder,
      pinnedHomeMessageId,
      applyPinnedHomeMessageId,
      showToast,
    ]
  );

  const startPersonalisedAudioDigest = async (overrideMode?: 'new_only' | 'all') => {
    if (audioDigestPrefs.selectedFeatureIds.length === 0) {
      setDigestQueue([]);
      setDigestSkippedCount(0);
      setDigestStatus('empty');
      showToast('Select at least one feature in My Daily Listening.');
      return;
    }

    const needsNewsletters =
      audioDigestPrefs.selectedFeatureIds.includes('newsletter_reader');
    const needsOffers = audioDigestPrefs.selectedFeatureIds.includes('offerbox');

    const [loadedDemoNewsletters, loadedDemoOffers] = await Promise.all([
      needsNewsletters && demoNewsletters.length === 0
        ? ensureDemoNewsletters()
        : Promise.resolve(demoNewsletters),
      needsOffers && demoOffers.length === 0
        ? ensureDemoOffers()
        : Promise.resolve(demoOffers),
    ]);

    const digestNewsletters = [...liveNewsletters, ...loadedDemoNewsletters];
    const digestOffers = [...liveExtractedOffers, ...loadedDemoOffers];

    const built = buildPersonalisedAudioDigest({
      preferences: audioDigestPrefs,
      playedIds: audioPlayedIds,
      language,
      messages: mereMessages,
      deadlines,
      conversations,
      customTrackers,
      watchAlerts,
      watchEvents,
      newsletters: digestNewsletters,
      offers: digestOffers,
      smsMode,
      smartExpenseState,
      autoPayMandates,
      mobileRecharges,
      financeReminders,
      gmailEmails: combinedGmailEmails,
      activities: allMergedActivities,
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
    void startPersonalisedAudioDigest();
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

  useEffect(() => {
    if (currentScreen === 'newsletter-detail' && currentEntry.newsletterId) {
      markNewsletterAsRead(currentEntry.newsletterId);
    }
  }, [currentScreen, currentEntry.newsletterId]);

  useEffect(() => {
    if (
      (currentScreen === 'newsletter-reader' || currentScreen === 'newsletter-detail') &&
      demoNewsletters.length === 0
    ) {
      void ensureDemoNewsletters();
    } else if (
      (currentScreen === 'offerbox' || currentScreen === 'offerbox-detail') &&
      demoOffers.length === 0
    ) {
      void ensureDemoOffers();
    }
  }, [
    currentScreen,
    demoNewsletters.length,
    demoOffers.length,
    ensureDemoNewsletters,
    ensureDemoOffers,
  ]);

  const pushScreen = useCallback((entry: NavEntry) => {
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
        top.offerId === entry.offerId &&
        top.moneyTab === entry.moneyTab &&
        top.sponsoredBrandId === entry.sponsoredBrandId &&
        top.gmailEmailId === entry.gmailEmailId &&
        top.gmailAccountId === entry.gmailAccountId &&
        top.khaasPalId === entry.khaasPalId &&
        top.khaasPalTab === entry.khaasPalTab
      ) {
        return prev;
      }
      return [...prev, entry];
    });
  }, []);

  const switchMainTab = useCallback((screen: ScreenName) => {
    stopSpeaking();
    setNavStack([{ screen }]);
  }, []);

  const goBack = useCallback(() => {
    stopSpeaking();
    setNavStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ screen: 'home' }]));
  }, []);

  const goHome = useCallback(() => {
    stopSpeaking();
    setNavStack([{ screen: 'home' }]);
  }, []);

  const openVoiceModal = useCallback((opts: {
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
  }, []);

  const handleHomeStartVoice = useCallback(() => {
    openVoiceModal({ mode: 'voice' });
  }, [openVoiceModal]);

  const handleHomeStartTyping = useCallback(() => {
    openVoiceModal({ mode: 'type' });
  }, [openVoiceModal]);

  const handleHomeRunExampleQuestion = useCallback(
    (q: string) => {
      openVoiceModal({ mode: 'voice', initialQuestion: q });
    },
    [openVoiceModal]
  );

  const handleHomeOpenCustomTracker = useCallback(
    (trackerId?: string) => {
      pushScreen({ screen: 'custom-space', trackerId });
    },
    [pushScreen]
  );

  const handleHomeOpenMessage = useCallback(
    (messageId: string) => {
      pushScreen({ screen: 'message-detail', messageId });
    },
    [pushScreen]
  );

  const handleHomeDismissPinnedMessage = useCallback(() => {
    const currentPinned = pinnedHomeMessageIdRef.current;
    if (currentPinned) {
      setHiddenPinnedMessageIds((prev) =>
        prev.includes(currentPinned) ? prev : [...prev, currentPinned]
      );
    }
    applyPinnedHomeMessageId(null);
    showToast('Dismissed from homepage. Message remains in Mere Messages.');
  }, [applyPinnedHomeMessageId, showToast]);

  const handleHomeHideFeature = useCallback(
    (featureId: string) => {
      applyHiddenFeatures((prev) =>
        prev.includes(featureId) ? prev : [...prev, featureId]
      );
      showToast('Hidden from homepage. Manage anytime in Hidden.');
    },
    [applyHiddenFeatures, showToast]
  );

  const handleHomeNavigate = useCallback(
    (
      target:
        | 'messages'
        | 'gmail'
        | 'saved-messages'
        | 'spam-messages'
        | 'updates'
        | 'deadlines'
        | 'languages'
        | 'accounts'
        | 'money-summary'
        | 'custom-space'
        | 'message-watch'
        | 'family-connect'
        | 'khaas-pal'
        | 'newsletter-reader'
        | 'offerbox'
        | 'maps-explorer'
        | 'my-activities'
    ) => {
      pushScreen({ screen: target });
    },
    [pushScreen]
  );

  // My Activities CRUD + Reminder Handlers
  const handleSaveActivity = useCallback(
    (activity: ActivityRecord, isEdit: boolean) => {
      const scope = userScopeRef.current;
      setStoredUserActivities((prev) => {
        const filtered = prev.filter((item) => item.id !== activity.id);
        const next = [activity, ...filtered].slice(0, 250);
        saveUserActivitiesForUser(scope, next);
        return next;
      });
      showToast(isEdit ? `Updated "${activity.title}"` : `Added "${activity.title}"`);
    },
    [showToast]
  );

  const handleToggleActivityComplete = useCallback(
    (activity: ActivityRecord) => {
      const scope = userScopeRef.current;
      const nowIso = new Date().toISOString();
      const nextCompleted = activity.status !== 'completed';
      const updated: ActivityRecord = {
        ...activity,
        status: nextCompleted ? 'completed' : 'pending',
        completedAt: nextCompleted ? nowIso : null,
        updatedAt: nowIso,
      };
      setStoredUserActivities((prev) => {
        const filtered = prev.filter((item) => item.id !== activity.id);
        const next = [updated, ...filtered].slice(0, 250);
        saveUserActivitiesForUser(scope, next);
        return next;
      });
      showToast(
        nextCompleted
          ? `Marked "${activity.title}" completed`
          : `Reopened "${activity.title}"`
      );
    },
    [showToast]
  );

  const handleDeleteActivity = useCallback(
    (activity: ActivityRecord) => {
      const scope = userScopeRef.current;
      const nowIso = new Date().toISOString();
      const tombstone: ActivityRecord = {
        ...activity,
        deleted: true,
        updatedAt: nowIso,
      };
      setStoredUserActivities((prev) => {
        const filtered = prev.filter((item) => item.id !== activity.id);
        const next = [tombstone, ...filtered].slice(0, 250);
        saveUserActivitiesForUser(scope, next);
        return next;
      });
      showToast(`Deleted "${activity.title}"`);
    },
    [showToast]
  );

  const handleDismissActivityReminder = useCallback(
    (reminder: ActivityReminderRecord) => {
      const scope = userScopeRef.current;
      setDismissedActivityReminderKeys((prev) => {
        if (prev.includes(reminder.dismissKey)) return prev;
        const next = [reminder.dismissKey, ...prev].slice(0, 200);
        saveDismissedActivityReminderKeysForUser(scope, next);
        return next;
      });
      showToast('Reminder dismissed from Home Screen.');
    },
    [showToast]
  );

  // Khaas Pal computed collections & interactive handlers
  const khaasPalInvitations = useMemo(
    () => mergeKhaasPalInvitations(DEMO_KHAAS_PAL_INVITATIONS, storedKhaasPalItems),
    [storedKhaasPalItems]
  );

  const khaasPalPendingCount = useMemo(
    () =>
      khaasPalInvitations.filter(
        (inv) => inv.boxType === 'received' && inv.rsvpStatus === 'pending'
      ).length,
    [khaasPalInvitations]
  );

  const pinnedKhaasPalInvitations = useMemo(
    () =>
      khaasPalInvitations.filter(
        (inv) => inv.isPinnedHomeNotification && !inv.isHomeNotificationDismissed
      ),
    [khaasPalInvitations]
  );

  const recentKhaasPalSenders = useMemo(
    () => Array.from(new Set(mereMessages.map((m) => m.sender))).slice(0, 6),
    [mereMessages]
  );

  const defaultKhaasPalHostName = useMemo(
    () =>
      sessionInfo?.user?.displayName ||
      gmailAccounts[0]?.displayName ||
      '',
    [sessionInfo?.user?.displayName, gmailAccounts]
  );

  const activeKhaasPalInvitation = useMemo(() => {
    if (sharedModalInvitation) return sharedModalInvitation;
    if (!activeKhaasPalInvitationId) return null;
    return (
      khaasPalInvitations.find((inv) => inv.id === activeKhaasPalInvitationId) ?? null
    );
  }, [sharedModalInvitation, activeKhaasPalInvitationId, khaasPalInvitations]);

  const handleSaveKhaasPalInvitation = useCallback(
    async (inv: KhaasPalInvitation) => {
      const scope = userScopeRef.current;
      setStoredKhaasPalItems((prev) => {
        const next = mergeKhaasPalInvitations(prev, [inv]);
        saveKhaasPalItemsForUser(scope, next);
        return next;
      });
      await saveKhaasPalInvitationOnBackend(inv);
    },
    []
  );

  const handleKhaasPalRsvp = useCallback(
    async (invitationId: string, status: KhaasPalRsvpStatus) => {
      const nowIso = new Date().toISOString();
      const target =
        khaasPalInvitations.find((inv) => inv.id === invitationId) ??
        (sharedModalInvitation?.id === invitationId ? sharedModalInvitation : undefined);
      if (!target) return;

      const updated: KhaasPalInvitation = {
        ...target,
        rsvpStatus: status,
        rsvpRespondedAt: nowIso,
        updatedAt: nowIso,
      };

      const scope = userScopeRef.current;
      setStoredKhaasPalItems((prev) => {
        const next = mergeKhaasPalInvitations(prev, [updated]);
        saveKhaasPalItemsForUser(scope, next);
        return next;
      });
      if (sharedModalInvitation?.id === invitationId) {
        setSharedModalInvitation(updated);
      }

      if (target.shareCode) {
        void submitSharedKhaasPalRsvp(target.shareCode, status);
      }
      void saveKhaasPalInvitationOnBackend(updated);

      const label =
        status === 'accepted'
          ? 'Invitation accepted!'
          : status === 'maybe'
            ? 'Marked as Maybe Later.'
            : 'Invitation declined.';
      showToast(label);
    },
    [khaasPalInvitations, sharedModalInvitation, showToast]
  );

  const handleMarkKhaasPalOpened = useCallback(
    (invitationId: string) => {
      const target = khaasPalInvitations.find((inv) => inv.id === invitationId);
      if (!target || target.openedAt) return;
      const nowIso = new Date().toISOString();
      const updated: KhaasPalInvitation = {
        ...target,
        openedAt: nowIso,
        updatedAt: nowIso,
      };
      const scope = userScopeRef.current;
      setStoredKhaasPalItems((prev) => {
        const next = mergeKhaasPalInvitations(prev, [updated]);
        saveKhaasPalItemsForUser(scope, next);
        return next;
      });
      void saveKhaasPalInvitationOnBackend(updated);
    },
    [khaasPalInvitations]
  );

  const handleDeleteKhaasPalInvitation = useCallback(
    async (invitationId: string) => {
      const scope = userScopeRef.current;
      setStoredKhaasPalItems((prev) => {
        const next = prev.filter((item) => item.id !== invitationId);
        saveKhaasPalItemsForUser(scope, next);
        return next;
      });
      await deleteKhaasPalInvitationOnBackend(invitationId);
      showToast('Invitation deleted.');
    },
    [showToast]
  );

  const handleToggleKhaasPalHomePin = useCallback(
    (invitationId: string) => {
      const target = khaasPalInvitations.find((inv) => inv.id === invitationId);
      if (!target) return;
      const currentlyVisibleOnHome =
        Boolean(target.isPinnedHomeNotification) && !target.isHomeNotificationDismissed;
      const nowIso = new Date().toISOString();
      const updated: KhaasPalInvitation = {
        ...target,
        isPinnedHomeNotification: !currentlyVisibleOnHome,
        isHomeNotificationDismissed: currentlyVisibleOnHome,
        updatedAt: nowIso,
      };
      const scope = userScopeRef.current;
      setStoredKhaasPalItems((prev) => {
        const next = mergeKhaasPalInvitations(prev, [updated]);
        saveKhaasPalItemsForUser(scope, next);
        return next;
      });
      void saveKhaasPalInvitationOnBackend(updated);
      showToast(
        currentlyVisibleOnHome
          ? 'Removed from Home Screen.'
          : 'Pinned to Home Screen as special invitation!'
      );
    },
    [khaasPalInvitations, showToast]
  );

  const handleDismissKhaasPalNotification = useCallback(
    (invitationId: string) => {
      const target = khaasPalInvitations.find((inv) => inv.id === invitationId);
      if (!target) return;
      const nowIso = new Date().toISOString();
      const updated: KhaasPalInvitation = {
        ...target,
        isHomeNotificationDismissed: true,
        updatedAt: nowIso,
      };
      const scope = userScopeRef.current;
      setStoredKhaasPalItems((prev) => {
        const next = mergeKhaasPalInvitations(prev, [updated]);
        saveKhaasPalItemsForUser(scope, next);
        return next;
      });
      void saveKhaasPalInvitationOnBackend(updated);
      showToast('Dismissed from Home Screen. Invitation remains in Khaas Pal.');
    },
    [khaasPalInvitations, showToast]
  );

  const handleOpenSponsoredStore = useCallback(
    (sponsoredBrandId: string) => {
      pushScreen({ screen: 'sponsored-store', sponsoredBrandId });
    },
    [pushScreen]
  );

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

  const refreshFromBackendSession = async (autoSyncId?: string | null) => {
    const sess = await fetchAuthSession();
    setSessionInfo(sess);
    setMobileVerification(sess.mobileVerification ?? null);

    if (sess.authenticated && sess.user) {
      setSessionBannerDismissed(false);
      setGmailDemoSimulated(false);
      if (!firebaseUidRef.current) {
        applyUserScopeChange(getUserStorageScope(sess.user.id, sess.user.email));
      }
      setGmailAccounts((prev) => {
        const legacy = prev.filter((acc) => acc.slotName !== 'oauth_backend');
        return [...sess.gmailAccounts, ...legacy];
      });
      if (autoSyncId) {
        return syncBackendAccount(autoSyncId);
      }
      for (const acc of sess.gmailAccounts) {
        if (acc.status === 'connected') {
          void syncBackendAccount(acc.id).catch(() => {
            // handled per account
          });
        }
      }
    }
    return null;
  };

  const handleToggleRememberMe = (next: boolean) => {
    setRememberMe(next);
    try {
      window.localStorage.setItem('vaanisetu_remember_me_v1', next ? 'true' : 'false');
    } catch {
      // ignore
    }
  };

  const handleSignInWithGoogle = async () => {
    setSigningInWithGoogle(true);
    setAuthError(null);
    try {
      const result = await startGoogleOAuthPopup({
        purpose: 'login',
        rememberMe,
      });
      await refreshFromBackendSession(result.accountId ?? null);
      showToast(`Signed in as ${result.email || 'Google user'}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.';
      setAuthError(msg);
    } finally {
      setSigningInWithGoogle(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setAuthError(null);
    try {
      await logoutVaaniSession();
      const backendIds = new Set(
        gmailAccountsRef.current
          .filter((acc) => acc.slotName === 'oauth_backend')
          .map((acc) => acc.id)
      );
      setSessionInfo({
        authenticated: false,
        sessionExpired: false,
        user: null,
        session: null,
        csrfToken: null,
        gmailAccounts: [],
        mobileVerification: null,
      });
      setMobileVerification(null);
      setGmailAccounts((prev) => prev.filter((acc) => acc.slotName !== 'oauth_backend'));
      setLiveGmailMessagesByAccount((prev) => {
        const next = { ...prev };
        backendIds.forEach((id) => delete next[id]);
        return next;
      });
      setGmailInboxByAccount((prev) => {
        const next = { ...prev };
        backendIds.forEach((id) => delete next[id]);
        return next;
      });
      setSelectedGmailAccountFilter((curr) =>
        curr !== 'all' && backendIds.has(curr) ? 'all' : curr
      );
      setLiveNewslettersByAccount((prev) => {
        const next = { ...prev };
        backendIds.forEach((id) => delete next[id]);
        return next;
      });
      if (!firebaseUidRef.current) {
        applyUserScopeChange('guest');
      }
      showToast('Signed out of VaaniSetu');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out right now.');
    } finally {
      setSigningOut(false);
    }
  };

  const handleConnectNewGmail = async () => {
    setAddingGmailAccount(true);
    setAddGmailError(null);
    try {
      const res = await startGoogleOAuthPopup({
        purpose: 'connect_gmail',
        rememberMe,
      });
      setGmailDemoSimulated(false);
      const synced = await refreshFromBackendSession(res.accountId ?? null);
      showToast(
        synced
          ? `${res.email || 'Gmail'} connected (${synced.messageCount} emails loaded)`
          : `${res.email || 'Gmail'} connected`
      );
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

    if (target.slotName === 'oauth_backend') {
      try {
        await startGoogleOAuthPopup({
          purpose: 'reconnect_gmail',
          rememberMe,
          accountId: target.id,
          loginHint: target.email,
        });
        const synced = await refreshFromBackendSession(target.id);
        showToast(
          synced
            ? `${target.email} reconnected (${synced.messageCount} emails loaded)`
            : `${target.email} reconnected`
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Could not reconnect this Gmail account.';
        setGmailAccounts((prev) =>
          prev.map((acc) =>
            acc.id === accountId ? { ...acc, isLoading: false, error: msg } : acc
          )
        );
      }
      return;
    }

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

    if (target.slotName === 'oauth_backend') {
      try {
        const synced = await syncBackendAccount(accountId);
        showToast(`Refreshed ${synced.messageCount} emails for ${target.email}`);
      } catch {
        // Error state and status updated on this account card
      }
      return;
    }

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
        if (acc.slotName === 'oauth_backend') {
          try {
            await syncBackendAccount(acc.id);
            refreshedCount += 1;
          } catch {
            expiredCount += 1;
          }
          return;
        }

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
      showToast('Some accounts need attention. Tap Reconnect on an account.');
    }
  };

  const handleDisconnectGmailAccount = async (accountId: string) => {
    const target = gmailAccountsRef.current.find((a) => a.id === accountId);
    if (!target) return;

    const remainingAccounts = gmailAccountsRef.current.filter((acc) => acc.id !== accountId);
    const activeUid = firebaseUidRef.current;
    if (isFirestoreSessionReady(activeUid) && firestoreReadyRef.current.gmail) {
      try {
        syncedGmailIdsRef.current = await syncGmailAccountsToFirestore(
          activeUid,
          remainingAccounts,
          syncedGmailIdsRef.current
        );
      } catch (err) {
        console.error('Failed to remove Gmail account from Firestore:', err);
      }
    }

    if (target.slotName === 'oauth_backend') {
      try {
        await disconnectBackendGmailAccount(target.id);
      } catch (err) {
        setAddGmailError(
          err instanceof Error ? err.message : 'Unable to disconnect Gmail account.'
        );
        return;
      }
    } else {
      await disconnectGmailAccountAuth(target.slotName, target.id);
    }

    setGmailAccounts(remainingAccounts);
    setLiveGmailMessagesByAccount((prev) => {
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
    setGmailInboxByAccount((prev) => {
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
    setSelectedGmailAccountFilter((curr) => (curr === accountId ? 'all' : curr));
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

  const handleSendMobileOtpAction = async (countryCode: string, phoneNumber: string) => {
    const result = await sendMobileOtp(countryCode, phoneNumber);
    showToast(`OTP sent to ${result.maskedPhone}`);
    return result;
  };

  const handleVerifyMobileOtpAction = async (
    countryCode: string,
    phoneNumber: string,
    otp: string
  ) => {
    const verified = await verifyMobileOtp(countryCode, phoneNumber, otp);
    setMobileVerification(verified);
    setSessionInfo((prev) => (prev ? { ...prev, mobileVerification: verified } : prev));
    showToast('Mobile number verified successfully');
    return verified;
  };

  const handleDisconnectMobileAction = async () => {
    await disconnectMobileNumber();
    setMobileVerification(null);
    setSessionInfo((prev) => (prev ? { ...prev, mobileVerification: null } : prev));
    showToast('Verified mobile number disconnected');
  };

  const handleRefreshNewsletters = async () => {
    const accounts = gmailAccountsRef.current;
    if (accounts.length === 0) return;

    const refreshTargets = accounts
      .map((acc) => ({
        acc,
        isBackend: acc.slotName === 'oauth_backend',
        token: acc.slotName === 'oauth_backend' ? null : getAccountAccessToken(acc.id),
      }))
      .filter((t) => t.isBackend || Boolean(t.token));

    if (refreshTargets.length === 0) {
      setNewslettersError(
        'Gmail sessions need reconnection in Connected Accounts to refresh live newsletters.'
      );
      return;
    }

    setNewslettersLoading(true);
    setNewslettersError(null);
    try {
      const settled = await Promise.allSettled(
        refreshTargets.map(async ({ acc, isBackend, token }) => {
          const items = isBackend
            ? await fetchBackendGmailNewsletters(acc.id)
            : await fetchLiveGmailNewsletters(token!, {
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
    const resolvedDemoNewsletters =
      demoNewsletters.length > 0 ? demoNewsletters : await ensureDemoNewsletters();
    const localMatches = [...liveNewsletters, ...resolvedDemoNewsletters].filter(
      (n) => n.dateKey === dateKey
    );
    const searchTargets = gmailAccountsRef.current
      .map((acc) => ({
        acc,
        isBackend: acc.slotName === 'oauth_backend',
        token: acc.slotName === 'oauth_backend' ? null : getAccountAccessToken(acc.id),
      }))
      .filter((t) => t.isBackend || Boolean(t.token));

    if (searchTargets.length === 0) {
      setNewsletterDateResults(localMatches);
      return;
    }

    setNewsletterDateSearchLoading(true);
    setNewslettersError(null);
    try {
      const settled = await Promise.allSettled(
        searchTargets.map(({ acc, isBackend, token }) =>
          isBackend
            ? fetchBackendGmailNewsletters(acc.id, { date: dateKey })
            : fetchLiveGmailNewsletters(token!, {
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
      const demoMatches = resolvedDemoNewsletters.filter((n) => n.dateKey === dateKey);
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

  const handleRefreshGmailInbox = async () => {
    if (gmailMode === 'demo_simulated') {
      setDemoGmailEmails(buildDemoGmailEmails('demo.user@gmail.com'));
      showToast('Demo Gmail refreshed');
      return;
    }
    const accounts =
      selectedGmailAccountFilter === 'all'
        ? gmailAccountsRef.current
        : gmailAccountsRef.current.filter((a) => a.id === selectedGmailAccountFilter);
    if (accounts.length === 0) return;

    await Promise.allSettled(accounts.map((acc) => syncGmailInboxForAccount(acc)));
    showToast('Gmail inbox synced');
  };

  const handleLoadMoreGmailInbox = async () => {
    if (gmailMode !== 'oauth_live') return;
    const accounts =
      selectedGmailAccountFilter === 'all'
        ? gmailAccountsRef.current
        : gmailAccountsRef.current.filter((a) => a.id === selectedGmailAccountFilter);
    const targets = accounts.filter((acc) => Boolean(gmailInboxByAccount[acc.id]?.nextPageToken));
    if (targets.length === 0) return;

    await Promise.allSettled(
      targets.map((acc) =>
        syncGmailInboxForAccount(acc, {
          pageToken: gmailInboxByAccount[acc.id]?.nextPageToken ?? null,
          append: true,
        })
      )
    );
  };

  const handleSearchGmailServer = async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed || gmailMode !== 'oauth_live') return;
    const accounts =
      selectedGmailAccountFilter === 'all'
        ? gmailAccountsRef.current
        : gmailAccountsRef.current.filter((a) => a.id === selectedGmailAccountFilter);
    if (accounts.length === 0) return;

    await Promise.allSettled(
      accounts.map((acc) =>
        syncGmailInboxForAccount(acc, {
          q: trimmed,
          append: true,
        })
      )
    );
  };

  const handleOpenGmailEmail = (email: GmailEmailItem) => {
    pushScreen({
      screen: 'gmail-detail',
      gmailEmailId: email.id,
      gmailAccountId: email.accountId,
    });
    if (email.isDemo || email.htmlBody || email.textBody) return;

    const targetAccount = gmailAccountsRef.current.find((a) => a.id === email.accountId);
    if (!targetAccount) return;

    void (async () => {
      try {
        let fullEmail: GmailEmailItem | null = null;
        if (targetAccount.slotName === 'oauth_backend') {
          fullEmail = await fetchBackendGmailEmailDetail(targetAccount.id, email.id);
        } else {
          const token = getAccountAccessToken(targetAccount.id);
          if (!token) return;
          fullEmail = await fetchLiveGmailEmailDetail(token, email.id, {
            id: targetAccount.id,
            email: targetAccount.email,
          });
        }
        if (!fullEmail) return;
        setGmailInboxByAccount((prev) => {
          const curr = prev[targetAccount.id];
          if (!curr) {
            return {
              ...prev,
              [targetAccount.id]: {
                emails: [fullEmail!],
                nextPageToken: null,
                loading: false,
                loadingMore: false,
                error: null,
              },
            };
          }
          const exists = curr.emails.some((item) => item.id === fullEmail!.id);
          return {
            ...prev,
            [targetAccount.id]: {
              ...curr,
              emails: exists
                ? curr.emails.map((item) => (item.id === fullEmail!.id ? fullEmail! : item))
                : [fullEmail!, ...curr.emails],
            },
          };
        });
        setSavedGmailSnapshots((prev) => {
          if (!prev[fullEmail!.id]) return prev;
          const next = { ...prev, [fullEmail!.id]: fullEmail! };
          saveSavedGmailSnapshotsForUser(userScopeRef.current, next);
          return next;
        });
      } catch {
        // Keep existing preview snippet if full email fetch fails
      }
    })();
  };

  const handleDeleteGmailEmail = async (
    email: GmailEmailItem
  ): Promise<{ ok: boolean; insufficientScope?: boolean; accountId?: string; error?: string }> => {
    const scope = userScopeRef.current;

    const removeEmailFromLocalState = () => {
      if (email.isDemo) {
        setDemoGmailEmails((prev) => prev.filter((item) => item.id !== email.id));
      } else {
        setGmailInboxByAccount((prev) => {
          const curr = prev[email.accountId];
          if (!curr) return prev;
          return {
            ...prev,
            [email.accountId]: {
              ...curr,
              emails: curr.emails.filter((item) => item.id !== email.id),
            },
          };
        });
      }

      setSavedMessageIds((prev) => {
        if (!prev.includes(email.id)) return prev;
        const next = prev.filter((id) => id !== email.id);
        saveSavedMessageIdsForUser(scope, next);
        return next;
      });

      setSavedGmailSnapshots((prev) => {
        if (!prev[email.id]) return prev;
        const next = { ...prev };
        delete next[email.id];
        saveSavedGmailSnapshotsForUser(scope, next);
        return next;
      });
    };

    if (email.isDemo) {
      removeEmailFromLocalState();
      showToast('Email deleted');
      if (currentScreen === 'gmail-detail') {
        goBack();
      }
      return { ok: true };
    }

    const targetAccount = gmailAccountsRef.current.find((a) => a.id === email.accountId);
    if (!targetAccount) {
      return {
        ok: false,
        error: 'Connected Gmail account not found for this email.',
      };
    }

    try {
      if (targetAccount.slotName === 'oauth_backend') {
        await trashBackendGmailEmail(targetAccount.id, email.id);
      } else {
        const token = getAccountAccessToken(targetAccount.id);
        if (!token) {
          return {
            ok: false,
            accountId: targetAccount.id,
            error:
              'Google session expired. Please reconnect this Gmail account to delete emails.',
          };
        }
        await trashLiveGmailEmail(token, email.id);
      }

      removeEmailFromLocalState();
      showToast('Email moved to Trash');
      if (currentScreen === 'gmail-detail') {
        goBack();
      }
      return { ok: true };
    } catch (err) {
      if (err instanceof GmailApiError && err.code === 'INSUFFICIENT_SCOPE') {
        return {
          ok: false,
          insufficientScope: true,
          accountId: targetAccount.id,
          error: err.message,
        };
      }
      return {
        ok: false,
        accountId: targetAccount.id,
        error: err instanceof Error ? err.message : 'Unable to delete this email right now.',
      };
    }
  };

  const handleGrantGmailDeletePermission = async (accountId: string): Promise<void> => {
    const target = gmailAccountsRef.current.find((a) => a.id === accountId);
    if (!target) return;

    if (target.slotName === 'oauth_backend') {
      await startGoogleOAuthPopup({
        purpose: 'reconnect_gmail',
        rememberMe,
        accountId: target.id,
        loginHint: target.email,
        scopeMode: 'modify',
      });
      await refreshFromBackendSession(target.id);
      setGmailAccounts((prev) =>
        prev.map((acc) => (acc.id === target.id ? { ...acc, canModifyGmail: true } : acc))
      );
      showToast(`Delete permission enabled for ${target.email}`);
      return;
    }

    const res = await connectGmailAccountOAuth({
      slotName: target.slotName,
      loginHint: target.email,
      scopeMode: 'modify',
    });
    setAccountAccessToken(target.id, res.accessToken);
    setGmailAccounts((prev) =>
      prev.map((acc) => (acc.id === target.id ? { ...acc, canModifyGmail: true } : acc))
    );
    await syncGmailInboxForAccount({
      id: target.id,
      email: res.email,
      slotName: target.slotName,
    });
    showToast(`Delete permission enabled for ${res.email}`);
  };

  useEffect(() => {
    if (currentScreen !== 'gmail' || gmailMode !== 'oauth_live') return;
    for (const acc of gmailAccounts) {
      if (!gmailInboxByAccount[acc.id]) {
        void syncGmailInboxForAccount(acc);
      }
    }
  }, [currentScreen, gmailMode, gmailAccounts, gmailInboxByAccount, syncGmailInboxForAccount]);

  const copy = useMemo(() => getUiCopy(language), [language]);
  const langMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === language),
    [language]
  );

  const { watchActiveCount, watchReceivedCount } = useMemo(() => {
    let active = 0;
    let received = 0;
    for (const a of watchAlerts) {
      if (a.status === 'active') active += 1;
      if (a.matchedMessageIds.length > 0) received += 1;
    }
    return { watchActiveCount: active, watchReceivedCount: received };
  }, [watchAlerts]);

  const getScreenTitle = (): string => {
    switch (currentScreen) {
      case 'home':
        return 'VaaniSetu';
      case 'messages':
        return copy.myMessages;
      case 'gmail':
        return 'Gmail';
      case 'gmail-detail':
        return 'Email Details';
      case 'saved-messages':
        return 'Saved Messages';
      case 'spam-messages':
        return 'Spam Messages';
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
      case 'khaas-pal':
        return 'Khaas Pal';
      case 'newsletter-reader':
        return 'Newsletter Padhein';
      case 'newsletter-detail':
        return 'Read Newsletter';
      case 'offerbox':
        return 'OfferBox (Offers Padhein)';
      case 'offerbox-detail':
        return 'Offer Details';
      case 'sponsored-store': {
        const biz =
          SPONSORED_LOCAL_BUSINESSES[currentEntry.sponsoredBrandId ?? 'vatika-sitamarhi'] ??
          VATIKA_SITAMARHI_BUSINESS;
        return `${biz.brandName} – ${biz.cityLabel.split(',')[0].trim()}`;
      }
      case 'hidden-features':
        return 'Hidden Features';
      case 'maps-explorer':
        return 'Google Maps · Jagah & Raasta';
      case 'my-activities':
        return 'My Activities';
      default:
        return 'VaaniSetu';
    }
  };

  const selectedMessage = currentEntry.messageId
    ? nonDeletedMessages.find((m) => m.id === currentEntry.messageId) ??
      (!deletedIdSet.has(currentEntry.messageId)
        ? DEMO_MESSAGES.find((m) => m.id === currentEntry.messageId)
        : undefined)
    : undefined;

  const selectedNewsletter = currentEntry.newsletterId
    ? (combinedNewsletters.find((n) => n.id === currentEntry.newsletterId) ??
      newsletterDateResults?.find((n) => n.id === currentEntry.newsletterId))
    : undefined;

  const selectedOffer = currentEntry.offerId
    ? combinedOffers.find((o) => o.id === currentEntry.offerId)
    : undefined;

  const selectedGmailEmail = currentEntry.gmailEmailId
    ? (combinedGmailEmails.find((em) => em.id === currentEntry.gmailEmailId) ??
      savedGmailSnapshots[currentEntry.gmailEmailId])
    : undefined;

  const selectedConversation = currentEntry.conversationId
    ? conversations.find((c) => c.id === currentEntry.conversationId)
    : undefined;

  const voiceFocusedMessage = voiceFocusedMessageId
    ? mereMessages.find((m) => m.id === voiceFocusedMessageId)
    : undefined;

  const voiceExistingHistory = voiceActiveConversationId
    ? conversations.find((c) => c.id === voiceActiveConversationId)?.turns
    : undefined;

  const bottomNavItems = useMemo<
    Array<{
      id: ScreenName;
      label: string;
      icon: React.ReactNode;
    }>
  >(
    () => [
      { id: 'home', label: copy.home, icon: <Home className="w-5 h-5" /> },
      {
        id: 'messages',
        label: copy.messages,
        icon: <MessageSquareText className="w-5 h-5" />,
      },
      { id: 'updates', label: copy.updates, icon: <AlertCircle className="w-5 h-5" /> },
      { id: 'deadlines', label: 'Deadlines', icon: <CalendarClock className="w-5 h-5" /> },
      { id: 'history', label: copy.history, icon: <History className="w-5 h-5" /> },
    ],
    [copy]
  );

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

  const appShell = (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <div className="flex-1 flex flex-col md:flex-row overflow-x-hidden">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 p-4 justify-between z-30">
        <div className="space-y-6">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={goHome}
            className="flex items-center gap-3 px-2 py-1 text-left"
          >
            <VaaniSetuLogo className="w-11 h-11" />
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
            <button
              type="button"
              onClick={() => pushScreen({ screen: 'my-activities' })}
              className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                currentScreen === 'my-activities'
                  ? 'bg-teal-50 text-teal-900'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className={currentScreen === 'my-activities' ? 'text-teal-700' : 'text-slate-500'}>
                <ClipboardList className="w-5 h-5" />
              </span>
              <span>My Activities</span>
            </button>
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
            onClick={() => pushScreen({ screen: 'maps-explorer' })}
            className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
              currentScreen === 'maps-explorer'
                ? 'bg-teal-50 text-teal-900'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Compass className="w-4 h-4 text-slate-500" />
            <span>Maps &amp; Places</span>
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
              <VaaniSetuLogo className="md:hidden w-9 h-9" />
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
          {sessionInfo?.sessionExpired &&
            !sessionInfo.authenticated &&
            !sessionBannerDismissed &&
            currentScreen !== 'accounts' && (
              <div
                role="alert"
                className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-950"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-5 h-5 text-amber-700 shrink-0" />
                  <span>
                    Your VaaniSetu session expired. Sign in with Google to restore your connected Gmail accounts.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => pushScreen({ screen: 'accounts' })}
                    className="min-h-[36px] px-3.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs transition-colors"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessionBannerDismissed(true)}
                    className="min-h-[36px] px-2.5 rounded-xl hover:bg-amber-100 text-amber-900 font-semibold text-xs"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          {currentScreen === 'home' && (
            <HomeScreen
              language={language}
              messages={mereMessages}
              transactions={paymentTransactions}
              savedCount={savedMessages.length}
              spamCount={spamEntries.length}
              deadlines={deadlines}
              customTrackers={customTrackers}
              hiddenFeatureIds={hiddenFeatureIds}
              watchActiveCount={watchActiveCount}
              watchReceivedCount={watchReceivedCount}
              gmailMode={gmailMode}
              connectedGmailEmails={connectedGmailEmails}
              gmailEmailCount={combinedGmailEmails.length}
              gmailUnreadCount={gmailUnreadCount}
              smsMode={smsMode}
              pinnedMessage={pinnedHomeMessage}
              financeReminders={financeReminders}
              khaasPalPendingCount={khaasPalPendingCount}
              khaasPalTotalCount={khaasPalInvitations.length}
              pinnedKhaasPalInvitations={pinnedKhaasPalInvitations}
              activities={allMergedActivities}
              activityReminders={activityReminders}
              onStartVoice={handleHomeStartVoice}
              onStartTyping={handleHomeStartTyping}
              onRunExampleQuestion={handleHomeRunExampleQuestion}
              onOpenCustomTracker={handleHomeOpenCustomTracker}
              onOpenMessage={handleHomeOpenMessage}
              onDismissPinnedMessage={handleHomeDismissPinnedMessage}
              onOpenFinanceTab={(tab) => pushScreen({ screen: 'money-summary', moneyTab: tab })}
              onDismissFinanceReminder={handleDismissFinanceReminder}
              onOpenKhaasPalInvitation={(invId) => setActiveKhaasPalInvitationId(invId)}
              onDismissKhaasPalNotification={handleDismissKhaasPalNotification}
              onDismissActivityReminder={handleDismissActivityReminder}
              onHideFeature={handleHomeHideFeature}
              onOpenSponsoredStore={handleOpenSponsoredStore}
              onNavigate={handleHomeNavigate}
            />
          )}

          {currentScreen !== 'home' && (
            <Suspense fallback={<ScreenSuspenseFallback />}>

          {currentScreen === 'messages' && (
            <MessagesScreen
              messages={mereMessages}
              selectedCategory={messageCategory}
              onSelectCategory={setMessageCategory}
              language={language}
              speechRate={speechRate}
              savedMessageIds={savedIdSet}
              onToggleSaveMessage={handleToggleSaveMessage}
              onMarkAsSpam={handleMarkAsSpam}
              homeVisibilityByMessageId={homeVisibilityByMessageId}
              onToggleHomeVisibility={handleToggleMessageHomeVisibility}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
            />
          )}

          {currentScreen === 'gmail' && (
            <GmailScreen
              emails={combinedGmailEmails}
              savedEmailIds={savedIdSet}
              connectedAccounts={gmailAccounts}
              gmailMode={gmailMode}
              selectedAccountFilter={selectedGmailAccountFilter}
              onSelectAccountFilter={setSelectedGmailAccountFilter}
              isSyncing={gmailSyncLoading}
              syncError={gmailSyncError}
              hasMorePages={gmailHasMorePages}
              isLoadingMore={gmailLoadingMore}
              language={language}
              speechRate={speechRate}
              onChangeLanguage={setLanguage}
              onRefresh={() => {
                void handleRefreshGmailInbox();
              }}
              onLoadMore={() => {
                void handleLoadMoreGmailInbox();
              }}
              onSearchServer={(query) => {
                void handleSearchGmailServer(query);
              }}
              onConnectGmail={() => {
                if (authConfig && !authConfig.googleOAuthConfigured) {
                  pushScreen({ screen: 'accounts' });
                  return;
                }
                void handleConnectNewGmail();
              }}
              onEnableDemoGmail={() => {
                setGmailDemoSimulated(true);
                showToast('Demo Gmail preview enabled');
              }}
              onManageAccounts={() => pushScreen({ screen: 'accounts' })}
              onOpenEmail={handleOpenGmailEmail}
              onToggleSaveEmail={handleToggleSaveGmailEmail}
              onDeleteEmail={handleDeleteGmailEmail}
              onGrantDeletePermission={handleGrantGmailDeletePermission}
            />
          )}

          {currentScreen === 'gmail-detail' && selectedGmailEmail && (
            <GmailDetailScreen
              email={selectedGmailEmail}
              isSaved={savedIdSet.has(selectedGmailEmail.id)}
              defaultLanguage={language}
              defaultSpeechRate={speechRate}
              onChangeLanguage={setLanguage}
              onBack={goBack}
              onToggleSave={handleToggleSaveGmailEmail}
              onDelete={handleDeleteGmailEmail}
              onGrantDeletePermission={handleGrantGmailDeletePermission}
            />
          )}

          {currentScreen === 'saved-messages' && (
            <SavedMessagesScreen
              messages={savedMessages}
              language={language}
              speechRate={speechRate}
              onRemoveSaved={handleToggleSaveMessage}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
              onOpenMereMessages={() => switchMainTab('messages')}
            />
          )}

          {currentScreen === 'spam-messages' && (
            <SpamMessagesScreen
              spamEntries={spamEntries}
              onOpenMessage={(messageId) =>
                pushScreen({ screen: 'message-detail', messageId })
              }
              onRestoreToMereMessages={handleRestoreFromSpam}
              onDeletePermanently={handleDeleteSpamPermanently}
              onOpenMereMessages={() => switchMainTab('messages')}
            />
          )}

          {currentScreen === 'message-detail' && selectedMessage && (() => {
            const detailVis = homeVisibilityByMessageId[selectedMessage.id];
            const linkedReminder = reminderByMessageId.get(selectedMessage.id);
            const isShown =
              detailVis !== undefined
                ? detailVis.status === 'visible'
                : pinnedHomeMessageId === selectedMessage.id;
            const spamInfo = spamClassificationById.get(selectedMessage.id);
            const isMsgSpam = Boolean(spamInfo?.isSpam);

            return (
              <MessageDetailScreen
                message={selectedMessage}
                language={language}
                speechRate={speechRate}
                isShownOnHomepage={isShown}
                isHomeNotification={Boolean(detailVis || pinnedHomeMessageId === selectedMessage.id)}
                homeStatusDescription={
                  linkedReminder
                    ? linkedReminder.title
                    : detailVis?.label
                }
                isSaved={savedIdSet.has(selectedMessage.id)}
                isSpam={isMsgSpam}
                spamReason={spamInfo?.reason}
                onToggleSave={handleToggleSaveMessage}
                onToggleSpam={(msgId) => {
                  if (isMsgSpam) {
                    handleRestoreFromSpam(msgId);
                  } else {
                    handleMarkAsSpam(msgId);
                  }
                }}
                onToggleShowOnHomepage={handleToggleMessageHomeVisibility}
                onAskFollowUp={(msg) =>
                  openVoiceModal({ mode: 'voice', focusedMessageId: msg.id })
                }
                onOpenDeadlines={() => switchMainTab('deadlines')}
              />
            );
          })()}

          {currentScreen === 'updates' && (
            <UpdatesScreen
              messages={mereMessages}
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
              messages={mereMessages}
              deadlines={deadlines}
              watchAlerts={watchAlerts}
              watchEvents={watchEvents}
              transactions={paymentTransactions}
              autoPayMandates={autoPayMandates}
              mobileRecharges={mobileRecharges}
              paymentOffers={paymentOffers}
              financeReminders={financeReminders}
              activities={allMergedActivities}
              activityReminders={activityReminders}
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
              sessionInfo={sessionInfo}
              authConfig={authConfig}
              rememberMe={rememberMe}
              signingInWithGoogle={signingInWithGoogle}
              signingOut={signingOut}
              authError={authError}
              gmailMode={gmailMode}
              gmailAccounts={gmailAccounts}
              addingGmailAccount={addingGmailAccount}
              addGmailError={addGmailError}
              smsMode={smsMode}
              mobileVerification={mobileVerification}
              onToggleRememberMe={handleToggleRememberMe}
              onSignInWithGoogle={handleSignInWithGoogle}
              onSignOut={handleSignOut}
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
              onSendMobileOtp={handleSendMobileOtpAction}
              onVerifyMobileOtp={handleVerifyMobileOtpAction}
              onDisconnectMobile={handleDisconnectMobileAction}
            />
          )}

          {currentScreen === 'money-summary' && (
            <MoneySummaryScreen
              messages={mereMessages}
              smsMode={smsMode}
              language={language}
              speechRate={speechRate}
              initialTab={currentEntry.moneyTab}
              smartExpenseState={smartExpenseState}
              notificationRuntimeStatus={notificationRuntimeStatus}
              autoPayMandates={autoPayMandates}
              mobileRecharges={mobileRecharges}
              paymentOffers={paymentOffers}
              autoPaySettings={autoPaySettings}
              financeReminders={financeReminders}
              onUpdateAutoPaySettings={applyAutoPaySettings}
              onIngestFinanceMessage={handleIngestFinanceMessage}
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
              messages={mereMessages}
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
              messages={mereMessages}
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

          {currentScreen === 'khaas-pal' && (
            <KhaasPalScreen
              invitations={khaasPalInvitations}
              initialTab={currentEntry.khaasPalTab ?? 'received'}
              defaultHostName={defaultKhaasPalHostName}
              recentSenders={recentKhaasPalSenders}
              onOpenInvitation={(invId) => setActiveKhaasPalInvitationId(invId)}
              onSaveCreatedInvitation={handleSaveKhaasPalInvitation}
              onDeleteInvitation={handleDeleteKhaasPalInvitation}
              onToggleHomePin={handleToggleKhaasPalHomePin}
              onNotify={showToast}
            />
          )}

          {currentScreen === 'newsletter-reader' && (
            <NewsletterScreen
              gmailMode={gmailMode}
              connectedGmailEmails={connectedGmailEmails}
              newsletters={combinedNewsletters}
              readNewsletterIds={readNewsletterIds}
              newslettersLoading={newslettersLoading}
              newslettersError={newslettersError}
              activeDateFilter={newsletterDatePreset}
              customDateKey={newsletterDateFilter}
              customDateSearchResults={newsletterDateResults}
              customDateSearchLoading={newsletterDateSearchLoading}
              listenLanguage={newsletterLanguage}
              speechRate={speechRate}
              userScope={userScope}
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
              onOpenNewsletter={(newsletterId) => {
                markNewsletterAsRead(newsletterId);
                pushScreen({ screen: 'newsletter-detail', newsletterId });
              }}
            />
          )}

          {currentScreen === 'newsletter-detail' && selectedNewsletter && (
            <NewsletterDetailScreen
              newsletter={selectedNewsletter}
              onBack={goBack}
              defaultLanguage={newsletterLanguage}
              onChangeLanguage={setNewsletterLanguage}
              defaultSpeechRate={speechRate}
              userScope={userScope}
            />
          )}

          {currentScreen === 'offerbox' && (
            <OfferBoxScreen
              gmailMode={gmailMode}
              connectedGmailEmails={connectedGmailEmails}
              offers={combinedOffers}
              hiddenOfferIds={hiddenOfferIds}
              selectedCategory={offerCategory}
              selectedDateFilter={offerDateFilter}
              onSelectCategory={setOfferCategory}
              onSelectDateFilter={setOfferDateFilter}
              onOpenOffer={(offerId) =>
                pushScreen({ screen: 'offerbox-detail', offerId })
              }
              onHideOffer={applyHideOffer}
              onRestoreOffer={applyRestoreOffer}
            />
          )}

          {currentScreen === 'offerbox-detail' && selectedOffer && (
            <OfferBoxDetailScreen offer={selectedOffer} onBack={goBack} />
          )}

          {currentScreen === 'sponsored-store' && (
            <SponsoredStoreScreen
              business={
                SPONSORED_LOCAL_BUSINESSES[
                  currentEntry.sponsoredBrandId ?? 'vatika-sitamarhi'
                ] ?? VATIKA_SITAMARHI_BUSINESS
              }
              onBackHome={goHome}
              onOpenFullMaps={(query) =>
                pushScreen({ screen: 'maps-explorer', initialMapQuery: query })
              }
            />
          )}

          {currentScreen === 'maps-explorer' && (
            <MapsExplorerScreen
              initialQuery={currentEntry.initialMapQuery}
              messages={mereMessages}
              khaasPalInvitations={khaasPalInvitations}
            />
          )}

          {currentScreen === 'my-activities' && (
            <MyActivitiesScreen
              activities={allMergedActivities}
              reminders={activityReminders}
              language={language}
              speechRate={speechRate}
              onSaveActivity={handleSaveActivity}
              onToggleComplete={handleToggleActivityComplete}
              onDeleteActivity={handleDeleteActivity}
              onDismissReminder={handleDismissActivityReminder}
              onAskVoiceQuestion={(q) =>
                openVoiceModal({ mode: 'voice', initialQuestion: q })
              }
              onOpenSourceMessage={(sourceId, channel) => {
                if (channel === 'Gmail Inbox') {
                  pushScreen({ screen: 'gmail-detail', gmailEmailId: sourceId });
                } else {
                  pushScreen({ screen: 'message-detail', messageId: sourceId });
                }
              }}
            />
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
            </Suspense>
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
      {voiceOpen && (
        <Suspense fallback={null}>
          <VoiceAssistantModal
            isOpen={voiceOpen}
            initialMode={voiceMode}
            initialQuestion={voiceInitialQuestion}
            focusedMessage={voiceFocusedMessage}
            existingHistory={voiceExistingHistory}
            language={language}
            speechRate={speechRate}
            autoSpeak={autoSpeak}
            messages={mereMessages}
            deadlines={deadlines}
            watchAlerts={watchAlerts}
            watchEvents={watchEvents}
            transactions={paymentTransactions}
            autoPayMandates={autoPayMandates}
            mobileRecharges={mobileRecharges}
            paymentOffers={paymentOffers}
            financeReminders={financeReminders}
            activities={allMergedActivities}
            activityReminders={activityReminders}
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
        </Suspense>
      )}

      {/* Message Watch Arrival Notification Modal */}
      {pendingArrival && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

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
          void startPersonalisedAudioDigest('all');
        }}
        onOpenSettings={() => setAudioSettingsOpen(true)}
        onNavigateItem={(target) => pushScreen(target)}
      />

      {/* My Daily Listening Preferences Modal */}
      {audioSettingsOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
      {/* Khaas Pal Interactive Digital Invitation Experience Modal / Deep-Link Viewer */}
      {activeKhaasPalInvitation && (
        <Suspense fallback={null}>
          <KhaasPalInteractiveExperience
            invitation={activeKhaasPalInvitation}
            mode={sharedModalInvitation ? 'shared' : 'modal'}
            onClose={() => {
              setActiveKhaasPalInvitationId(null);
              if (sharedModalInvitation) {
                setSharedModalInvitation(null);
                clearInviteCodeFromLocation();
              }
            }}
            onRsvp={handleKhaasPalRsvp}
            onMarkOpened={handleMarkKhaasPalOpened}
            onNotify={showToast}
          />
        </Suspense>
      )}
      </div>
    </div>
  );

  if (!googleMapsApiKey) {
    return appShell;
  }

  return (
    <APIProvider
      apiKey={googleMapsApiKey}
      libraries={['places', 'routes', 'marker']}
      region="IN"
      language="en"
    >
      {appShell}
    </APIProvider>
  );
}
