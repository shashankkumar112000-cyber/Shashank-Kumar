import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type {
  ActivityCategory,
  ActivityLifecycleStatus,
  ActivityRecord,
  ActivitySourceType,
  AudioDigestPreferences,
  AutoPayMandate,
  AutoPayMandateStatus,
  AutoPayNotificationSettings,
  AutoPayPaymentStatus,
  AutoPayReminderPreset,
  ConnectedGmailAccount,
  CustomTracker,
  DetectedNotificationTransaction,
  FinanceSourceChannel,
  HomeFeatureId,
  KhaasPalCategoryId,
  KhaasPalExperienceType,
  KhaasPalInteractionStyle,
  KhaasPalInvitation,
  KhaasPalRsvpStatus,
  KhaasPalThemeColorId,
  LanguageCode,
  MessageCategory,
  MessageWatchAlert,
  MobileRechargeRecord,
  NotificationCombo,
  PaymentAppId,
  PaymentOfferPlatform,
  PaymentOfferRecord,
  PaymentOfferStatus,
  PaymentOfferType,
  SmartExpenseTrackingState,
  SpendingCategory,
  TrackerTopic,
} from '../types/vaani';
import { auth, db, handleFirestoreError, OperationType } from './firebaseClient';

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const ALLOWED_LANGUAGES = new Set<LanguageCode>([
  'hinglish',
  'hi',
  'en',
  'mr',
  'ta',
  'te',
  'bn',
  'gu',
  'kn',
  'pa',
  'ml',
]);
const ALLOWED_PRESET_ROLES = new Set(['patient', 'business', 'student', 'custom']);
const ALLOWED_CATEGORIES = new Set<MessageCategory>([
  'Banking',
  'Bills',
  'Healthcare',
  'Government',
  'Other',
]);
const ALLOWED_ALERT_STATUSES = new Set(['active', 'paused', 'received']);
const ALLOWED_NOTIFICATION_COMBOS = new Set<NotificationCombo>([
  'sound_only',
  'vibration_only',
  'voice_only',
  'sound_vibration',
  'voice_vibration',
  'sound_voice_vibration',
]);
const ALLOWED_APP_IDS = new Set<PaymentAppId>(['gpay', 'phonepe', 'paytm', 'other']);
const ALLOWED_SPENDING_CATEGORIES = new Set<SpendingCategory>([
  'Food',
  'Shopping',
  'Travel',
  'Bills',
  'Transfers',
]);
const ALLOWED_AUTOPAY_PRESETS = new Set<AutoPayReminderPreset>([
  '2',
  '3',
  '5',
  '7',
  'custom',
]);
const ALLOWED_AUTOPAY_PAYMENT_STATUSES = new Set<AutoPayPaymentStatus>([
  'activated',
  'upcoming',
  'completed',
  'failed',
  'cancelled',
]);
const ALLOWED_AUTOPAY_MANDATE_STATUSES = new Set<AutoPayMandateStatus>([
  'active',
  'paused',
  'cancelled',
  'expired',
]);
const ALLOWED_FINANCE_CHANNELS = new Set<FinanceSourceChannel>([
  'Demo SMS',
  'Demo Email',
  'Gmail',
  'Notification',
  'Manual',
]);
const ALLOWED_OFFER_PLATFORMS = new Set<PaymentOfferPlatform>([
  'Paytm',
  'PhonePe',
  'Google Pay',
  'Amazon Pay',
  'BHIM',
  'CRED',
  'MobiKwik',
  'Other Payment App',
]);
const ALLOWED_OFFER_TYPES = new Set<PaymentOfferType>(['cashback', 'discount', 'reward']);
const ALLOWED_OFFER_STATUSES = new Set<PaymentOfferStatus>([
  'active',
  'expiring_soon',
  'expired',
  'unknown_expiry',
]);
const ALLOWED_KP_EXPERIENCE_TYPES = new Set<KhaasPalExperienceType>([
  'invitation',
  'greeting',
  'celebration',
  'surprise_message',
  'memory',
  'event_page',
]);
const ALLOWED_KP_CATEGORIES = new Set<KhaasPalCategoryId>([
  'birthday',
  'wedding',
  'engagement',
  'anniversary',
  'housewarming',
  'party',
  'graduation',
  'festival',
  'custom',
]);
const ALLOWED_KP_INTERACTIONS = new Set<KhaasPalInteractionStyle>([
  'open_envelope',
  'reveal_surprise',
  'event_countdown',
  'elegant_card',
  'photo_memory',
]);
const ALLOWED_KP_THEMES = new Set<KhaasPalThemeColorId>([
  'lavender_peach',
  'royal_gold',
  'rose_blush',
  'saffron_warm',
  'emerald_festive',
  'midnight_plum',
]);
const ALLOWED_KP_RSVP = new Set<KhaasPalRsvpStatus>([
  'pending',
  'accepted',
  'maybe',
  'declined',
]);
const ALLOWED_KP_CHANNELS = new Set<'vaanisetu' | 'link' | 'whatsapp' | 'email'>([
  'vaanisetu',
  'link',
  'whatsapp',
  'email',
]);
const ALLOWED_ACTIVITY_CATEGORIES = new Set<ActivityCategory>([
  'Laundry and Dry Cleaning',
  'Repairs and Maintenance',
  'Medical Appointments',
  'Vehicle Servicing',
  'Courier and Parcel Collection',
  'Document Collection',
  'Shopping and Orders',
  'Salon and Personal Services',
  'Library and Book Returns',
  'Other Activities',
]);
const ALLOWED_ACTIVITY_STATUSES = new Set<ActivityLifecycleStatus>([
  'pending',
  'ready',
  'scheduled',
  'completed',
  'cancelled',
]);
const ALLOWED_ACTIVITY_SOURCE_TYPES = new Set<ActivitySourceType>([
  'demo',
  'detected_message',
  'manual',
]);
const ALLOWED_ACTIVITY_CHANNELS = new Set<FinanceSourceChannel | 'Gmail Inbox'>([
  'Demo SMS',
  'Demo Email',
  'Gmail',
  'Gmail Inbox',
  'Notification',
  'Manual',
]);

// Lightweight client-side caches keyed by UID/path to eliminate redundant pre-write getDoc reads
// and unchanged document writes during incremental syncs.
let activeTrackingUid: string | null = null;
const knownDocExists = new Map<string, boolean>();
const lastSyncedSignature = new Map<string, string>();

function ensureTrackingUid(uid: string): void {
  if (activeTrackingUid !== uid) {
    activeTrackingUid = uid;
    knownDocExists.clear();
    lastSyncedSignature.clear();
  }
}

function recordSnapshotDocState(path: string, exists: boolean, signature?: string): void {
  knownDocExists.set(path, exists);
  if (!exists) {
    lastSyncedSignature.delete(path);
  } else if (signature !== undefined) {
    lastSyncedSignature.set(path, signature);
  }
}

function clearDeletedDocState(path: string): void {
  knownDocExists.set(path, false);
  lastSyncedSignature.delete(path);
}

async function writeDocumentOptimized(
  path: string,
  ref: ReturnType<typeof doc>,
  createPayload: Record<string, unknown>,
  updatePayload: Record<string, unknown>,
  signature: string
): Promise<void> {
  if (knownDocExists.get(path) === true && lastSyncedSignature.get(path) === signature) {
    return;
  }

  const known = knownDocExists.get(path);
  if (known === true) {
    try {
      await updateDoc(ref, updatePayload);
      lastSyncedSignature.set(path, signature);
      return;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== 'not-found') {
        throw err;
      }
      knownDocExists.set(path, false);
    }
  } else if (known === false) {
    await setDoc(ref, createPayload);
    knownDocExists.set(path, true);
    lastSyncedSignature.set(path, signature);
    return;
  }

  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, createPayload);
  } else {
    await updateDoc(ref, updatePayload);
  }
  knownDocExists.set(path, true);
  lastSyncedSignature.set(path, signature);
}

function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (cleaned && ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}_${Date.now()}`;
}

function truncateStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function sanitizeStringList(
  items: unknown,
  maxItems: number,
  maxItemLen: number
): string[] {
  if (!Array.isArray(items)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxItemLen);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function isFirestoreSessionReady(uid: string | null | undefined): uid is string {
  return Boolean(
    uid &&
      ID_REGEX.test(uid) &&
      auth.currentUser &&
      auth.currentUser.uid === uid &&
      auth.currentUser.emailVerified
  );
}

export interface PersistedUserPreferences {
  language: LanguageCode;
  speechRate: number;
  autoSpeak: boolean;
  hiddenFeatureIds: string[];
  pinnedHomeMessageId: string | null;
  audioDigestPrefs: AudioDigestPreferences;
  audioPlayedIds: string[];
  hiddenOfferIds: string[];
  readNewsletterIds: string[];
  savedMessageIds?: string[];
  manualSpamMessageIds?: string[];
  restoredNonSpamMessageIds?: string[];
  deletedMessageIds?: string[];
  dashboardCardOrder?: string[];
}

export async function syncUserPrivateProfile(user: User): Promise<void> {
  if (!user.emailVerified || !user.email || !ID_REGEX.test(user.uid)) return;
  ensureTrackingUid(user.uid);
  const path = `users/${user.uid}/private/profile`;
  const ref = doc(db, 'users', user.uid, 'private', 'profile');
  const email = truncateStr(user.email, 320);
  const displayName = truncateStr(user.displayName ?? '', 120);
  const signature = JSON.stringify({ email, displayName });
  try {
    await writeDocumentOptimized(
      path,
      ref,
      {
        uid: user.uid,
        email,
        ...(displayName ? { displayName } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      {
        email,
        ...(displayName ? { displayName } : {}),
        updatedAt: serverTimestamp(),
      },
      signature
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserPreferences(
  uid: string,
  callbacks: {
    onExists: (prefs: PersistedUserPreferences) => void;
    onMissing: () => void;
  }
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/settings/preferences`;
  const ref = doc(db, 'users', uid, 'settings', 'preferences');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        recordSnapshotDocState(path, false);
        callbacks.onMissing();
        return;
      }
      const data = snap.data();
      const lang: LanguageCode = ALLOWED_LANGUAGES.has(data.language as LanguageCode)
        ? (data.language as LanguageCode)
        : 'hinglish';
      const rateNum = Number(data.speechRate);
      const speechRate = Number.isFinite(rateNum)
        ? Math.min(3.0, Math.max(0.5, Number(rateNum.toFixed(2))))
        : 1.0;
      const pinnedRaw =
        typeof data.pinnedHomeMessageId === 'string' ? data.pinnedHomeMessageId : '';
      const normalized: PersistedUserPreferences = {
        language: lang,
        speechRate,
        autoSpeak: Boolean(data.autoSpeak),
        hiddenFeatureIds: sanitizeStringList(data.hiddenFeatureIds, 50, 80),
        pinnedHomeMessageId: pinnedRaw ? pinnedRaw : null,
        audioDigestPrefs: {
          selectedFeatureIds: sanitizeStringList(
            data.audioDigestSelectedFeatureIds,
            50,
            80
          ) as HomeFeatureId[],
          listeningMode: data.audioDigestListeningMode === 'all' ? 'all' : 'new_only',
          announceEmptySections: Boolean(data.audioDigestAnnounceEmptySections),
        },
        audioPlayedIds: sanitizeStringList(data.audioDigestPlayedIds, 500, 160),
        hiddenOfferIds: sanitizeStringList(data.hiddenOfferIds, 200, 128),
        readNewsletterIds: sanitizeStringList(data.readNewsletterIds, 500, 160),
        savedMessageIds: sanitizeStringList(data.savedMessageIds, 500, 128),
        manualSpamMessageIds: sanitizeStringList(data.manualSpamMessageIds, 500, 128),
        restoredNonSpamMessageIds: sanitizeStringList(data.restoredNonSpamMessageIds, 500, 128),
        deletedMessageIds: sanitizeStringList(data.deletedMessageIds, 500, 128),
        dashboardCardOrder: sanitizeStringList(data.dashboardCardOrder, 60, 80),
      };
      const payloadForSig = {
        language: normalized.language,
        speechRate: normalized.speechRate,
        autoSpeak: normalized.autoSpeak,
        hiddenFeatureIds: normalized.hiddenFeatureIds,
        pinnedHomeMessageId: truncateStr(normalized.pinnedHomeMessageId ?? '', 128),
        audioDigestSelectedFeatureIds: normalized.audioDigestPrefs.selectedFeatureIds,
        audioDigestListeningMode: normalized.audioDigestPrefs.listeningMode,
        audioDigestAnnounceEmptySections: normalized.audioDigestPrefs.announceEmptySections,
        audioDigestPlayedIds: normalized.audioPlayedIds,
        hiddenOfferIds: normalized.hiddenOfferIds,
        readNewsletterIds: normalized.readNewsletterIds,
        savedMessageIds: normalized.savedMessageIds ?? [],
        manualSpamMessageIds: normalized.manualSpamMessageIds ?? [],
        restoredNonSpamMessageIds: normalized.restoredNonSpamMessageIds ?? [],
        deletedMessageIds: normalized.deletedMessageIds ?? [],
        dashboardCardOrder: normalized.dashboardCardOrder ?? [],
      };
      recordSnapshotDocState(path, true, JSON.stringify(payloadForSig));
      callbacks.onExists(normalized);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveUserPreferencesToFirestore(
  uid: string,
  prefs: PersistedUserPreferences
): Promise<void> {
  if (!isFirestoreSessionReady(uid)) return;
  ensureTrackingUid(uid);
  const path = `users/${uid}/settings/preferences`;
  const ref = doc(db, 'users', uid, 'settings', 'preferences');
  const language: LanguageCode = ALLOWED_LANGUAGES.has(prefs.language)
    ? prefs.language
    : 'hinglish';
  const speechRate = Number.isFinite(prefs.speechRate)
    ? Math.min(3.0, Math.max(0.5, Number(prefs.speechRate.toFixed(2))))
    : 1.0;

  const payload = {
    language,
    speechRate,
    autoSpeak: Boolean(prefs.autoSpeak),
    hiddenFeatureIds: sanitizeStringList(prefs.hiddenFeatureIds, 50, 80),
    pinnedHomeMessageId: truncateStr(prefs.pinnedHomeMessageId ?? '', 128),
    audioDigestSelectedFeatureIds: sanitizeStringList(
      prefs.audioDigestPrefs.selectedFeatureIds,
      50,
      80
    ),
    audioDigestListeningMode:
      prefs.audioDigestPrefs.listeningMode === 'all' ? 'all' : 'new_only',
    audioDigestAnnounceEmptySections: Boolean(prefs.audioDigestPrefs.announceEmptySections),
    audioDigestPlayedIds: sanitizeStringList(prefs.audioPlayedIds, 500, 160),
    hiddenOfferIds: sanitizeStringList(prefs.hiddenOfferIds, 200, 128),
    readNewsletterIds: sanitizeStringList(prefs.readNewsletterIds, 500, 160),
    savedMessageIds: sanitizeStringList(prefs.savedMessageIds ?? [], 500, 128),
    manualSpamMessageIds: sanitizeStringList(prefs.manualSpamMessageIds ?? [], 500, 128),
    restoredNonSpamMessageIds: sanitizeStringList(prefs.restoredNonSpamMessageIds ?? [], 500, 128),
    deletedMessageIds: sanitizeStringList(prefs.deletedMessageIds ?? [], 500, 128),
    dashboardCardOrder: sanitizeStringList(prefs.dashboardCardOrder ?? [], 60, 80),
  };

  const { dashboardCardOrder: _omitOrder, ...corePayload } = payload;

  try {
    await writeDocumentOptimized(
      path,
      ref,
      {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      {
        ...payload,
        updatedAt: serverTimestamp(),
      },
      JSON.stringify(payload)
    );
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (
      code === 'permission-denied' ||
      msg.includes('missing or insufficient permissions')
    ) {
      try {
        await writeDocumentOptimized(
          path,
          ref,
          {
            ownerId: uid,
            ...corePayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          {
            ...corePayload,
            updatedAt: serverTimestamp(),
          },
          JSON.stringify(corePayload)
        );
        return;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.WRITE, path);
      }
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface PersistedSmartExpenseConfig {
  enabledApps: Record<PaymentAppId, boolean>;
  trackingPaused: boolean;
  consentAccepted: boolean;
}

export function subscribeSmartExpenseConfig(
  uid: string,
  callbacks: {
    onExists: (cfg: PersistedSmartExpenseConfig) => void;
    onMissing: () => void;
  }
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/settings/smartExpenseConfig`;
  const ref = doc(db, 'users', uid, 'settings', 'smartExpenseConfig');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        recordSnapshotDocState(path, false);
        callbacks.onMissing();
        return;
      }
      const data = snap.data();
      const enabledIds = new Set(sanitizeStringList(data.enabledAppIds, 10, 24));
      const normalized: PersistedSmartExpenseConfig = {
        enabledApps: {
          gpay: enabledIds.has('gpay'),
          phonepe: enabledIds.has('phonepe'),
          paytm: enabledIds.has('paytm'),
          other: enabledIds.has('other'),
        },
        trackingPaused: Boolean(data.trackingPaused),
        consentAccepted: Boolean(data.consentAccepted),
      };
      const enabledAppIds = (['gpay', 'phonepe', 'paytm', 'other'] as PaymentAppId[]).filter(
        (appId) => Boolean(normalized.enabledApps[appId])
      );
      recordSnapshotDocState(
        path,
        true,
        JSON.stringify({
          enabledAppIds,
          trackingPaused: normalized.trackingPaused,
          consentAccepted: normalized.consentAccepted,
        })
      );
      callbacks.onExists(normalized);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveSmartExpenseConfigToFirestore(
  uid: string,
  cfg: PersistedSmartExpenseConfig
): Promise<void> {
  if (!isFirestoreSessionReady(uid)) return;
  ensureTrackingUid(uid);
  const path = `users/${uid}/settings/smartExpenseConfig`;
  const ref = doc(db, 'users', uid, 'settings', 'smartExpenseConfig');
  const enabledAppIds = (['gpay', 'phonepe', 'paytm', 'other'] as PaymentAppId[]).filter(
    (appId) => Boolean(cfg.enabledApps[appId])
  );
  const payload = {
    enabledAppIds,
    trackingPaused: Boolean(cfg.trackingPaused),
    consentAccepted: Boolean(cfg.consentAccepted),
  };

  try {
    await writeDocumentOptimized(
      path,
      ref,
      {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      {
        ...payload,
        updatedAt: serverTimestamp(),
      },
      JSON.stringify(payload)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function buildSmartExpenseUpdatePayload(txn: DetectedNotificationTransaction) {
  const amountVal =
    typeof txn.amount === 'number' && Number.isFinite(txn.amount) && txn.amount >= 0
      ? Math.min(100000000, txn.amount)
      : null;
  const referenceId = txn.referenceId ? truncateStr(txn.referenceId, 128) : undefined;
  const description = txn.description ? truncateStr(txn.description, 300) : undefined;

  return {
    amount: amountVal,
    direction:
      txn.direction === 'received' || txn.direction === 'spent' ? txn.direction : 'unknown',
    counterparty: truncateStr(txn.counterparty, 120, 'Unknown'),
    category: ALLOWED_SPENDING_CATEGORIES.has(txn.category) ? txn.category : 'Transfers',
    dateIso: truncateStr(txn.dateIso, 32),
    dateLabel: truncateStr(txn.dateLabel, 64),
    timeLabel: truncateStr(txn.timeLabel, 32),
    ...(referenceId ? { referenceId } : {}),
    ...(description ? { description } : {}),
    needsConfirmation: Boolean(txn.needsConfirmation),
    isUserEdited: Boolean(txn.isUserEdited),
  };
}

export function subscribeSmartExpenses(
  uid: string,
  onData: (txns: DetectedNotificationTransaction[]) => void
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/smartExpenses`;
  const q = query(collection(db, 'users', uid, 'smartExpenses'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const txns: DetectedNotificationTransaction[] = snap.docs.map((d) => {
        const data = d.data();
        const appId: PaymentAppId = ALLOWED_APP_IDS.has(data.appId as PaymentAppId)
          ? (data.appId as PaymentAppId)
          : 'other';
        const category: SpendingCategory = ALLOWED_SPENDING_CATEGORIES.has(
          data.category as SpendingCategory
        )
          ? (data.category as SpendingCategory)
          : 'Transfers';
        const direction =
          data.direction === 'received' || data.direction === 'spent'
            ? data.direction
            : 'unknown';
        const item: DetectedNotificationTransaction = {
          id: String(data.id ?? d.id),
          fingerprint: String(data.fingerprint ?? d.id),
          appId,
          appName: String(data.appName ?? 'UPI'),
          amount: typeof data.amount === 'number' ? data.amount : null,
          direction,
          counterparty: String(data.counterparty ?? 'Unknown'),
          category,
          dateIso: String(data.dateIso ?? ''),
          dateLabel: String(data.dateLabel ?? ''),
          timeLabel: String(data.timeLabel ?? ''),
          referenceId: typeof data.referenceId === 'string' ? data.referenceId : undefined,
          description: typeof data.description === 'string' ? data.description : undefined,
          sourceLabel: 'Detected from notification',
          rawNotificationText: String(data.rawNotificationText ?? ''),
          needsConfirmation: Boolean(data.needsConfirmation),
          isUserEdited: Boolean(data.isUserEdited),
          isSampleTest: Boolean(data.isSampleTest),
        };
        const docId = sanitizeId(item.id, 'exp');
        recordSnapshotDocState(
          `users/${uid}/smartExpenses/${docId}`,
          true,
          JSON.stringify(buildSmartExpenseUpdatePayload(item))
        );
        return item;
      });
      txns.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
      onData(txns);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncSmartExpensesToFirestore(
  uid: string,
  nextTxns: DetectedNotificationTransaction[],
  prevIds: Set<string>
): Promise<Set<string>> {
  if (!isFirestoreSessionReady(uid)) return prevIds;
  ensureTrackingUid(uid);
  const nextIdMap = new Map<string, DetectedNotificationTransaction>();
  for (const t of nextTxns) {
    nextIdMap.set(sanitizeId(t.id, 'exp'), t);
  }

  const tasks: Array<Promise<void>> = [];

  for (const oldId of prevIds) {
    if (!nextIdMap.has(oldId)) {
      const path = `users/${uid}/smartExpenses/${oldId}`;
      tasks.push(
        (async () => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'smartExpenses', oldId));
            clearDeletedDocState(path);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        })()
      );
    }
  }

  for (const [docId, txn] of nextIdMap.entries()) {
    const path = `users/${uid}/smartExpenses/${docId}`;
    const ref = doc(db, 'users', uid, 'smartExpenses', docId);
    const mutable = buildSmartExpenseUpdatePayload(txn);
    const signature = JSON.stringify(mutable);

    tasks.push(
      (async () => {
        try {
          await writeDocumentOptimized(
            path,
            ref,
            {
              ownerId: uid,
              id: docId,
              fingerprint: truncateStr(txn.fingerprint || docId, 256, docId),
              appId: ALLOWED_APP_IDS.has(txn.appId) ? txn.appId : 'other',
              appName: truncateStr(txn.appName, 64, 'UPI'),
              ...mutable,
              sourceLabel: truncateStr(txn.sourceLabel, 64, 'Detected from notification'),
              rawNotificationText: truncateStr(txn.rawNotificationText, 1000),
              isSampleTest: Boolean(txn.isSampleTest),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            {
              ...mutable,
              updatedAt: serverTimestamp(),
            },
            signature
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return new Set(nextIdMap.keys());
}

function buildCustomTrackerPayload(tracker: CustomTracker) {
  return {
    name: truncateStr(tracker.name, 100, 'My Section'),
    presetRole: ALLOWED_PRESET_ROLES.has(tracker.presetRole) ? tracker.presetRole : 'custom',
    topics: sanitizeStringList(tracker.topics, 20, 40),
    keywords: sanitizeStringList(tracker.keywords, 50, 64),
    createdAtLabel: truncateStr(tracker.createdAtLabel, 64, 'Today'),
  };
}

export function subscribeCustomTrackers(
  uid: string,
  onData: (trackers: CustomTracker[]) => void
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/customTrackers`;
  const q = query(collection(db, 'users', uid, 'customTrackers'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: CustomTracker[] = snap.docs.map((d) => {
        const data = d.data();
        const role = ALLOWED_PRESET_ROLES.has(String(data.presetRole))
          ? (data.presetRole as CustomTracker['presetRole'])
          : 'custom';
        const tracker: CustomTracker = {
          id: String(data.id ?? d.id),
          name: String(data.name ?? 'Custom Tracker'),
          presetRole: role,
          topics: sanitizeStringList(data.topics, 20, 40) as TrackerTopic[],
          keywords: sanitizeStringList(data.keywords, 50, 64),
          createdAtLabel: String(data.createdAtLabel ?? 'Today'),
        };
        const docId = sanitizeId(tracker.id, 'tracker');
        recordSnapshotDocState(
          `users/${uid}/customTrackers/${docId}`,
          true,
          JSON.stringify(buildCustomTrackerPayload(tracker))
        );
        return tracker;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncCustomTrackersToFirestore(
  uid: string,
  trackers: CustomTracker[],
  prevIds: Set<string>
): Promise<Set<string>> {
  if (!isFirestoreSessionReady(uid)) return prevIds;
  ensureTrackingUid(uid);
  const nextMap = new Map<string, CustomTracker>();
  for (const t of trackers) {
    nextMap.set(sanitizeId(t.id, 'tracker'), t);
  }

  const tasks: Array<Promise<void>> = [];

  for (const oldId of prevIds) {
    if (!nextMap.has(oldId)) {
      const path = `users/${uid}/customTrackers/${oldId}`;
      tasks.push(
        (async () => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'customTrackers', oldId));
            clearDeletedDocState(path);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        })()
      );
    }
  }

  for (const [docId, tracker] of nextMap.entries()) {
    const path = `users/${uid}/customTrackers/${docId}`;
    const ref = doc(db, 'users', uid, 'customTrackers', docId);
    const payload = buildCustomTrackerPayload(tracker);
    const signature = JSON.stringify(payload);
    tasks.push(
      (async () => {
        try {
          await writeDocumentOptimized(
            path,
            ref,
            {
              ownerId: uid,
              id: docId,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            {
              ...payload,
              updatedAt: serverTimestamp(),
            },
            signature
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return new Set(nextMap.keys());
}

function buildWatchAlertMutableFields(alert: MessageWatchAlert) {
  const lastMatchedAtLabel = alert.lastMatchedAtLabel
    ? truncateStr(alert.lastMatchedAtLabel, 64)
    : undefined;

  return {
    alertName: truncateStr(alert.alertName, 120, 'Alert'),
    sender: truncateStr(alert.sender, 120),
    keywords: sanitizeStringList(alert.keywords, 30, 64),
    description: truncateStr(alert.description, 500),
    category: ALLOWED_CATEGORIES.has(alert.category) ? alert.category : 'Other',
    status: ALLOWED_ALERT_STATUSES.has(alert.status) ? alert.status : 'active',
    keepMonitoring: Boolean(alert.keepMonitoring),
    notificationCombo: ALLOWED_NOTIFICATION_COMBOS.has(alert.notificationCombo)
      ? alert.notificationCombo
      : 'sound_voice_vibration',
    matchedMessageIds: sanitizeStringList(alert.matchedMessageIds, 100, 128),
    ...(lastMatchedAtLabel ? { lastMatchedAtLabel } : {}),
  };
}

export function subscribeWatchAlerts(
  uid: string,
  onData: (alerts: MessageWatchAlert[]) => void
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/watchAlerts`;
  const q = query(collection(db, 'users', uid, 'watchAlerts'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: MessageWatchAlert[] = snap.docs.map((d) => {
        const data = d.data();
        const category = ALLOWED_CATEGORIES.has(data.category as MessageCategory)
          ? (data.category as MessageCategory)
          : 'Other';
        const status = ALLOWED_ALERT_STATUSES.has(String(data.status))
          ? (data.status as MessageWatchAlert['status'])
          : 'active';
        const combo = ALLOWED_NOTIFICATION_COMBOS.has(data.notificationCombo as NotificationCombo)
          ? (data.notificationCombo as NotificationCombo)
          : 'sound_voice_vibration';
        const alert: MessageWatchAlert = {
          id: String(data.id ?? d.id),
          alertName: String(data.alertName ?? 'Alert'),
          sender: String(data.sender ?? ''),
          keywords: sanitizeStringList(data.keywords, 30, 64),
          description: String(data.description ?? ''),
          category,
          status,
          keepMonitoring: Boolean(data.keepMonitoring),
          createdAtLabel: String(data.createdAtLabel ?? 'Today'),
          notificationCombo: combo,
          matchedMessageIds: sanitizeStringList(data.matchedMessageIds, 100, 128),
          lastMatchedAtLabel:
            typeof data.lastMatchedAtLabel === 'string' ? data.lastMatchedAtLabel : undefined,
        };
        const docId = sanitizeId(alert.id, 'watch');
        recordSnapshotDocState(
          `users/${uid}/watchAlerts/${docId}`,
          true,
          JSON.stringify(buildWatchAlertMutableFields(alert))
        );
        return alert;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncWatchAlertsToFirestore(
  uid: string,
  alerts: MessageWatchAlert[],
  prevIds: Set<string>
): Promise<Set<string>> {
  if (!isFirestoreSessionReady(uid)) return prevIds;
  ensureTrackingUid(uid);
  const nextMap = new Map<string, MessageWatchAlert>();
  for (const a of alerts) {
    nextMap.set(sanitizeId(a.id, 'watch'), a);
  }

  const tasks: Array<Promise<void>> = [];

  for (const oldId of prevIds) {
    if (!nextMap.has(oldId)) {
      const path = `users/${uid}/watchAlerts/${oldId}`;
      tasks.push(
        (async () => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'watchAlerts', oldId));
            clearDeletedDocState(path);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        })()
      );
    }
  }

  for (const [docId, alert] of nextMap.entries()) {
    const path = `users/${uid}/watchAlerts/${docId}`;
    const ref = doc(db, 'users', uid, 'watchAlerts', docId);
    const mutableFields = buildWatchAlertMutableFields(alert);
    const signature = JSON.stringify(mutableFields);

    tasks.push(
      (async () => {
        try {
          await writeDocumentOptimized(
            path,
            ref,
            {
              ownerId: uid,
              id: docId,
              ...mutableFields,
              createdAtLabel: truncateStr(alert.createdAtLabel, 64, 'Today'),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            {
              ...mutableFields,
              updatedAt: serverTimestamp(),
            },
            signature
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return new Set(nextMap.keys());
}

function buildGmailAccountPayload(acc: ConnectedGmailAccount) {
  const email = truncateStr(acc.email, 320);
  const displayName = acc.displayName ? truncateStr(acc.displayName, 120) : undefined;
  const lastSyncedAtIso = acc.lastSyncedAtIso
    ? truncateStr(acc.lastSyncedAtIso, 64)
    : undefined;
  const lastSyncedLabel = acc.lastSyncedLabel
    ? truncateStr(acc.lastSyncedLabel, 64)
    : undefined;

  return {
    email,
    ...(displayName ? { displayName } : {}),
    slotName: truncateStr(acc.slotName, 128, '[DEFAULT]'),
    emailCount: Math.max(0, Math.min(100000, Number(acc.emailCount) || 0)),
    newsletterCount: Math.max(0, Math.min(100000, Number(acc.newsletterCount) || 0)),
    ...(lastSyncedAtIso ? { lastSyncedAtIso } : {}),
    ...(lastSyncedLabel ? { lastSyncedLabel } : {}),
    connectedAtIso: truncateStr(acc.connectedAtIso, 64, new Date().toISOString()),
  };
}

export function subscribeGmailAccounts(
  uid: string,
  onData: (accounts: ConnectedGmailAccount[]) => void
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/gmailAccounts`;
  const q = query(collection(db, 'users', uid, 'gmailAccounts'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: ConnectedGmailAccount[] = snap.docs.map((d) => {
        const data = d.data();
        const slotName = String(data.slotName ?? '[DEFAULT]');
        const acc: ConnectedGmailAccount = {
          id: String(data.accountId ?? d.id),
          email: String(data.email ?? ''),
          displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
          slotName,
          status: slotName === 'oauth_backend' ? 'connected' : 'session_expired',
          isLoading: false,
          error: null,
          emailCount: typeof data.emailCount === 'number' ? data.emailCount : 0,
          newsletterCount: typeof data.newsletterCount === 'number' ? data.newsletterCount : 0,
          lastSyncedAtIso:
            typeof data.lastSyncedAtIso === 'string' ? data.lastSyncedAtIso : undefined,
          lastSyncedLabel:
            typeof data.lastSyncedLabel === 'string' ? data.lastSyncedLabel : undefined,
          connectedAtIso: String(data.connectedAtIso ?? new Date().toISOString()),
        };
        const docId = sanitizeId(acc.id, 'gmail');
        recordSnapshotDocState(
          `users/${uid}/gmailAccounts/${docId}`,
          true,
          JSON.stringify(buildGmailAccountPayload(acc))
        );
        return acc;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncGmailAccountsToFirestore(
  uid: string,
  accounts: ConnectedGmailAccount[],
  prevIds: Set<string>
): Promise<Set<string>> {
  if (!isFirestoreSessionReady(uid)) return prevIds;
  ensureTrackingUid(uid);
  const nextMap = new Map<string, ConnectedGmailAccount>();
  for (const acc of accounts) {
    nextMap.set(sanitizeId(acc.id, 'gmail'), acc);
  }

  const tasks: Array<Promise<void>> = [];

  for (const oldId of prevIds) {
    if (!nextMap.has(oldId)) {
      const path = `users/${uid}/gmailAccounts/${oldId}`;
      tasks.push(
        (async () => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'gmailAccounts', oldId));
            clearDeletedDocState(path);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        })()
      );
    }
  }

  for (const [docId, acc] of nextMap.entries()) {
    const email = truncateStr(acc.email, 320);
    if (!email) continue;
    const path = `users/${uid}/gmailAccounts/${docId}`;
    const ref = doc(db, 'users', uid, 'gmailAccounts', docId);
    const payload = buildGmailAccountPayload(acc);
    const signature = JSON.stringify(payload);

    tasks.push(
      (async () => {
        try {
          await writeDocumentOptimized(
            path,
            ref,
            {
              ownerId: uid,
              accountId: docId,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            {
              ...payload,
              updatedAt: serverTimestamp(),
            },
            signature
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return new Set(nextMap.keys());
}

export interface PersistedAutoPaySettings {
  settings: AutoPayNotificationSettings;
  dismissedReminderKeys: string[];
}

function normalizeAutoPaySettingsPayload(data: PersistedAutoPaySettings) {
  const preset: AutoPayReminderPreset = ALLOWED_AUTOPAY_PRESETS.has(data.settings.preset)
    ? data.settings.preset
    : '2';
  const rawDays = Number(data.settings.daysBefore);
  const daysBefore = Number.isFinite(rawDays)
    ? Math.min(60, Math.max(1, Math.round(rawDays)))
    : 2;
  return {
    preset,
    daysBefore,
    dismissedReminderKeys: sanitizeStringList(data.dismissedReminderKeys, 200, 160),
  };
}

export function subscribeAutoPaySettings(
  uid: string,
  callbacks: {
    onExists: (data: PersistedAutoPaySettings) => void;
    onMissing: () => void;
  }
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/settings/autoPaySettings`;
  const ref = doc(db, 'users', uid, 'settings', 'autoPaySettings');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        recordSnapshotDocState(path, false);
        callbacks.onMissing();
        return;
      }
      const raw = snap.data();
      const preset: AutoPayReminderPreset = ALLOWED_AUTOPAY_PRESETS.has(
        raw.preset as AutoPayReminderPreset
      )
        ? (raw.preset as AutoPayReminderPreset)
        : '2';
      const rawDays = Number(raw.daysBefore);
      const daysBefore = Number.isFinite(rawDays)
        ? Math.min(60, Math.max(1, Math.round(rawDays)))
        : 2;
      const normalized: PersistedAutoPaySettings = {
        settings: { preset, daysBefore },
        dismissedReminderKeys: sanitizeStringList(raw.dismissedReminderKeys, 200, 160),
      };
      recordSnapshotDocState(
        path,
        true,
        JSON.stringify(normalizeAutoPaySettingsPayload(normalized))
      );
      callbacks.onExists(normalized);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveAutoPaySettingsToFirestore(
  uid: string,
  data: PersistedAutoPaySettings
): Promise<void> {
  if (!isFirestoreSessionReady(uid)) return;
  ensureTrackingUid(uid);
  const path = `users/${uid}/settings/autoPaySettings`;
  const ref = doc(db, 'users', uid, 'settings', 'autoPaySettings');
  const payload = normalizeAutoPaySettingsPayload(data);

  try {
    await writeDocumentOptimized(
      path,
      ref,
      {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      {
        ...payload,
        updatedAt: serverTimestamp(),
      },
      JSON.stringify(payload)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function timestampToIso(val: unknown, fallbackIso: string): string {
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return fallbackIso;
}

function sanitizeNullableNum(val: unknown, max: number): number | null {
  if (val === null || val === undefined) return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.min(max, num);
}

function sanitizeNullableStr(val: unknown, maxLen: number): string | null {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'string') return null;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed || null;
}

function sanitizeMaskedPhoneStr(val: unknown): string | null {
  const s = sanitizeNullableStr(val, 24);
  if (!s) return null;
  const digits = s.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `XXXXXX${digits.slice(-4)}`;
  }
  return s;
}

function buildAutoPayMandateUpdatePayload(item: AutoPayMandate, docId: string) {
  return {
    serviceName: truncateStr(item.serviceName, 120, 'AutoPay Subscription'),
    amount: sanitizeNullableNum(item.amount, 100000000),
    mandateLimit: sanitizeNullableNum(item.mandateLimit, 100000000),
    activationDate: sanitizeNullableStr(item.activationDate, 32),
    nextPaymentDate: sanitizeNullableStr(item.nextPaymentDate, 32),
    lastPaymentDate: sanitizeNullableStr(item.lastPaymentDate, 32),
    paymentFrequency: sanitizeNullableStr(item.paymentFrequency, 48),
    paymentStatus: ALLOWED_AUTOPAY_PAYMENT_STATUSES.has(item.paymentStatus)
      ? item.paymentStatus
      : 'activated',
    mandateStatus: ALLOWED_AUTOPAY_MANDATE_STATUSES.has(item.mandateStatus)
      ? item.mandateStatus
      : 'active',
    paymentMethod: sanitizeNullableStr(item.paymentMethod, 80),
    sourceMessageId: sanitizeNullableStr(item.sourceMessageId, 128),
    sourceFingerprint: truncateStr(item.sourceFingerprint || docId, 256, docId),
    sourceChannel: ALLOWED_FINANCE_CHANNELS.has(item.sourceChannel)
      ? item.sourceChannel
      : 'Manual',
    rawText: truncateStr(item.rawText, 1000),
  };
}

export function subscribeAutoPayMandates(
  uid: string,
  onData: (mandates: AutoPayMandate[]) => void
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/autoPayMandates`;
  const q = query(collection(db, 'users', uid, 'autoPayMandates'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const nowIso = new Date().toISOString();
      const list: AutoPayMandate[] = snap.docs.map((d) => {
        const data = d.data();
        const docId = sanitizeId(String(data.id ?? d.id), 'ap');
        const mandate: AutoPayMandate = {
          id: docId,
          serviceName: String(data.serviceName ?? 'AutoPay Subscription'),
          amount: typeof data.amount === 'number' ? data.amount : null,
          mandateLimit: typeof data.mandateLimit === 'number' ? data.mandateLimit : null,
          activationDate:
            typeof data.activationDate === 'string' ? data.activationDate : null,
          nextPaymentDate:
            typeof data.nextPaymentDate === 'string' ? data.nextPaymentDate : null,
          lastPaymentDate:
            typeof data.lastPaymentDate === 'string' ? data.lastPaymentDate : null,
          paymentFrequency:
            typeof data.paymentFrequency === 'string' ? data.paymentFrequency : null,
          paymentStatus: ALLOWED_AUTOPAY_PAYMENT_STATUSES.has(
            data.paymentStatus as AutoPayPaymentStatus
          )
            ? (data.paymentStatus as AutoPayPaymentStatus)
            : 'activated',
          mandateStatus: ALLOWED_AUTOPAY_MANDATE_STATUSES.has(
            data.mandateStatus as AutoPayMandateStatus
          )
            ? (data.mandateStatus as AutoPayMandateStatus)
            : 'active',
          paymentMethod:
            typeof data.paymentMethod === 'string' ? data.paymentMethod : null,
          sourceMessageId:
            typeof data.sourceMessageId === 'string' ? data.sourceMessageId : undefined,
          sourceFingerprint: String(data.sourceFingerprint ?? docId),
          sourceChannel: ALLOWED_FINANCE_CHANNELS.has(
            data.sourceChannel as FinanceSourceChannel
          )
            ? (data.sourceChannel as FinanceSourceChannel)
            : 'Manual',
          rawText: String(data.rawText ?? ''),
          isDemo: Boolean(data.isDemo),
          createdAt: timestampToIso(data.createdAt, nowIso),
          updatedAt: timestampToIso(data.updatedAt, nowIso),
        };
        recordSnapshotDocState(
          `users/${uid}/autoPayMandates/${docId}`,
          true,
          JSON.stringify(buildAutoPayMandateUpdatePayload(mandate, docId))
        );
        return mandate;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncAutoPayMandatesToFirestore(
  uid: string,
  mandates: AutoPayMandate[],
  prevIds: Set<string>
): Promise<Set<string>> {
  if (!isFirestoreSessionReady(uid)) return prevIds;
  ensureTrackingUid(uid);
  const nextMap = new Map<string, AutoPayMandate>();
  for (const m of mandates) {
    nextMap.set(sanitizeId(m.id, 'ap'), m);
  }

  const tasks: Array<Promise<void>> = [];

  for (const oldId of prevIds) {
    if (!nextMap.has(oldId)) {
      const path = `users/${uid}/autoPayMandates/${oldId}`;
      tasks.push(
        (async () => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'autoPayMandates', oldId));
            clearDeletedDocState(path);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        })()
      );
    }
  }

  for (const [docId, mandate] of nextMap.entries()) {
    const path = `users/${uid}/autoPayMandates/${docId}`;
    const ref = doc(db, 'users', uid, 'autoPayMandates', docId);
    const mutable = buildAutoPayMandateUpdatePayload(mandate, docId);
    const signature = JSON.stringify(mutable);
    tasks.push(
      (async () => {
        try {
          await writeDocumentOptimized(
            path,
            ref,
            {
              ownerId: uid,
              id: docId,
              ...mutable,
              isDemo: Boolean(mandate.isDemo),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            {
              ...mutable,
              updatedAt: serverTimestamp(),
            },
            signature
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return new Set(nextMap.keys());
}

function buildMobileRechargeUpdatePayload(item: MobileRechargeRecord, docId: string) {
  return {
    operator: truncateStr(item.operator, 64, 'Mobile Recharge'),
    amount: sanitizeNullableNum(item.amount, 1000000),
    rechargeDate: sanitizeNullableStr(item.rechargeDate, 32),
    validityDays: sanitizeNullableNum(item.validityDays, 3650),
    expiryDate: sanitizeNullableStr(item.expiryDate, 32),
    dataAllowance: sanitizeNullableStr(item.dataAllowance, 120),
    callingBenefits: sanitizeNullableStr(item.callingBenefits, 120),
    planDetails: sanitizeNullableStr(item.planDetails, 200),
    mobileNumberMasked: sanitizeMaskedPhoneStr(item.mobileNumberMasked),
    sourceMessageId: sanitizeNullableStr(item.sourceMessageId, 128),
    sourceFingerprint: truncateStr(item.sourceFingerprint || docId, 256, docId),
    sourceChannel: ALLOWED_FINANCE_CHANNELS.has(item.sourceChannel)
      ? item.sourceChannel
      : 'Manual',
    rawText: truncateStr(item.rawText, 1000),
  };
}

export function subscribeMobileRecharges(
  uid: string,
  onData: (recharges: MobileRechargeRecord[]) => void
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/mobileRecharges`;
  const q = query(collection(db, 'users', uid, 'mobileRecharges'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const nowIso = new Date().toISOString();
      const list: MobileRechargeRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const docId = sanitizeId(String(data.id ?? d.id), 'rch');
        const record: MobileRechargeRecord = {
          id: docId,
          operator: String(data.operator ?? 'Mobile Recharge'),
          amount: typeof data.amount === 'number' ? data.amount : null,
          rechargeDate: typeof data.rechargeDate === 'string' ? data.rechargeDate : null,
          validityDays: typeof data.validityDays === 'number' ? data.validityDays : null,
          expiryDate: typeof data.expiryDate === 'string' ? data.expiryDate : null,
          dataAllowance: typeof data.dataAllowance === 'string' ? data.dataAllowance : null,
          callingBenefits:
            typeof data.callingBenefits === 'string' ? data.callingBenefits : null,
          planDetails: typeof data.planDetails === 'string' ? data.planDetails : null,
          mobileNumberMasked: sanitizeMaskedPhoneStr(data.mobileNumberMasked),
          sourceMessageId:
            typeof data.sourceMessageId === 'string' ? data.sourceMessageId : undefined,
          sourceFingerprint: String(data.sourceFingerprint ?? docId),
          sourceChannel: ALLOWED_FINANCE_CHANNELS.has(
            data.sourceChannel as FinanceSourceChannel
          )
            ? (data.sourceChannel as FinanceSourceChannel)
            : 'Manual',
          rawText: String(data.rawText ?? ''),
          isDemo: Boolean(data.isDemo),
          createdAt: timestampToIso(data.createdAt, nowIso),
          updatedAt: timestampToIso(data.updatedAt, nowIso),
        };
        recordSnapshotDocState(
          `users/${uid}/mobileRecharges/${docId}`,
          true,
          JSON.stringify(buildMobileRechargeUpdatePayload(record, docId))
        );
        return record;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncMobileRechargesToFirestore(
  uid: string,
  recharges: MobileRechargeRecord[],
  prevIds: Set<string>
): Promise<Set<string>> {
  if (!isFirestoreSessionReady(uid)) return prevIds;
  ensureTrackingUid(uid);
  const nextMap = new Map<string, MobileRechargeRecord>();
  for (const r of recharges) {
    nextMap.set(sanitizeId(r.id, 'rch'), r);
  }

  const tasks: Array<Promise<void>> = [];

  for (const oldId of prevIds) {
    if (!nextMap.has(oldId)) {
      const path = `users/${uid}/mobileRecharges/${oldId}`;
      tasks.push(
        (async () => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'mobileRecharges', oldId));
            clearDeletedDocState(path);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        })()
      );
    }
  }

  for (const [docId, record] of nextMap.entries()) {
    const path = `users/${uid}/mobileRecharges/${docId}`;
    const ref = doc(db, 'users', uid, 'mobileRecharges', docId);
    const mutable = buildMobileRechargeUpdatePayload(record, docId);
    const signature = JSON.stringify(mutable);
    tasks.push(
      (async () => {
        try {
          await writeDocumentOptimized(
            path,
            ref,
            {
              ownerId: uid,
              id: docId,
              ...mutable,
              isDemo: Boolean(record.isDemo),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            {
              ...mutable,
              updatedAt: serverTimestamp(),
            },
            signature
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return new Set(nextMap.keys());
}

function sanitizeOfferHttpUrl(val: unknown): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  try {
    const parsed = new URL(val.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
    return null;
  } catch {
    return null;
  }
}

function buildPaymentOfferUpdatePayload(item: PaymentOfferRecord, docId: string) {
  return {
    paymentPlatform: ALLOWED_OFFER_PLATFORMS.has(item.paymentPlatform)
      ? item.paymentPlatform
      : 'Other Payment App',
    merchantName: sanitizeNullableStr(item.merchantName, 100),
    offerType: ALLOWED_OFFER_TYPES.has(item.offerType) ? item.offerType : 'cashback',
    offerTypeLabel: truncateStr(item.offerTypeLabel, 48, 'Cashback'),
    applicableActivity: truncateStr(item.applicableActivity, 64, 'Eligible Purchase'),
    cashbackAmount: sanitizeNullableNum(item.cashbackAmount, 1000000),
    discountAmount: sanitizeNullableNum(item.discountAmount, 1000000),
    rewardLabel: sanitizeNullableStr(item.rewardLabel, 120),
    minimumTransactionAmount: sanitizeNullableNum(item.minimumTransactionAmount, 10000000),
    maximumCashbackLimit: sanitizeNullableNum(item.maximumCashbackLimit, 1000000),
    offerDescription: truncateStr(item.offerDescription, 400, 'Payment app offer'),
    expiryDate: sanitizeNullableStr(item.expiryDate, 32),
    termsAndConditions: sanitizeNullableStr(item.termsAndConditions, 400),
    offerLink: sanitizeOfferHttpUrl(item.offerLink),
    offerStatus: ALLOWED_OFFER_STATUSES.has(item.offerStatus)
      ? item.offerStatus
      : 'unknown_expiry',
    sourceMessageId: sanitizeNullableStr(item.sourceMessageId, 128),
    sourceFingerprint: truncateStr(item.sourceFingerprint || docId, 256, docId),
    sourcePlatform: ALLOWED_FINANCE_CHANNELS.has(item.sourcePlatform)
      ? item.sourcePlatform
      : 'Manual',
    rawText: truncateStr(item.rawText, 1000),
  };
}

export function subscribePaymentOffers(
  uid: string,
  onData: (offers: PaymentOfferRecord[]) => void
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/paymentOffers`;
  const q = query(collection(db, 'users', uid, 'paymentOffers'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const nowIso = new Date().toISOString();
      const list: PaymentOfferRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const docId = sanitizeId(String(data.id ?? d.id), 'offer');
        const record: PaymentOfferRecord = {
          id: docId,
          paymentPlatform: ALLOWED_OFFER_PLATFORMS.has(
            data.paymentPlatform as PaymentOfferPlatform
          )
            ? (data.paymentPlatform as PaymentOfferPlatform)
            : 'Other Payment App',
          merchantName: typeof data.merchantName === 'string' ? data.merchantName : null,
          offerType: ALLOWED_OFFER_TYPES.has(data.offerType as PaymentOfferType)
            ? (data.offerType as PaymentOfferType)
            : 'cashback',
          offerTypeLabel: String(data.offerTypeLabel ?? 'Cashback'),
          applicableActivity: String(data.applicableActivity ?? 'Eligible Purchase'),
          cashbackAmount: typeof data.cashbackAmount === 'number' ? data.cashbackAmount : null,
          discountAmount: typeof data.discountAmount === 'number' ? data.discountAmount : null,
          rewardLabel: typeof data.rewardLabel === 'string' ? data.rewardLabel : null,
          minimumTransactionAmount:
            typeof data.minimumTransactionAmount === 'number'
              ? data.minimumTransactionAmount
              : null,
          maximumCashbackLimit:
            typeof data.maximumCashbackLimit === 'number' ? data.maximumCashbackLimit : null,
          offerDescription: String(data.offerDescription ?? ''),
          expiryDate: typeof data.expiryDate === 'string' ? data.expiryDate : null,
          termsAndConditions:
            typeof data.termsAndConditions === 'string' ? data.termsAndConditions : null,
          offerLink: sanitizeOfferHttpUrl(data.offerLink),
          offerStatus: ALLOWED_OFFER_STATUSES.has(data.offerStatus as PaymentOfferStatus)
            ? (data.offerStatus as PaymentOfferStatus)
            : 'unknown_expiry',
          sourceMessageId:
            typeof data.sourceMessageId === 'string' ? data.sourceMessageId : undefined,
          sourceFingerprint: String(data.sourceFingerprint ?? docId),
          sourcePlatform: ALLOWED_FINANCE_CHANNELS.has(
            data.sourcePlatform as FinanceSourceChannel
          )
            ? (data.sourcePlatform as FinanceSourceChannel)
            : 'Manual',
          rawText: String(data.rawText ?? ''),
          isDemo: Boolean(data.isDemo),
          createdAt: timestampToIso(data.createdAt, nowIso),
          updatedAt: timestampToIso(data.updatedAt, nowIso),
        };
        recordSnapshotDocState(
          `users/${uid}/paymentOffers/${docId}`,
          true,
          JSON.stringify(buildPaymentOfferUpdatePayload(record, docId))
        );
        return record;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncPaymentOffersToFirestore(
  uid: string,
  offers: PaymentOfferRecord[],
  prevIds: Set<string>
): Promise<Set<string>> {
  if (!isFirestoreSessionReady(uid)) return prevIds;
  ensureTrackingUid(uid);
  const nextMap = new Map<string, PaymentOfferRecord>();
  for (const o of offers) {
    nextMap.set(sanitizeId(o.id, 'offer'), o);
  }

  const tasks: Array<Promise<void>> = [];

  for (const oldId of prevIds) {
    if (!nextMap.has(oldId)) {
      const path = `users/${uid}/paymentOffers/${oldId}`;
      tasks.push(
        (async () => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'paymentOffers', oldId));
            clearDeletedDocState(path);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        })()
      );
    }
  }

  for (const [docId, record] of nextMap.entries()) {
    const path = `users/${uid}/paymentOffers/${docId}`;
    const ref = doc(db, 'users', uid, 'paymentOffers', docId);
    const mutable = buildPaymentOfferUpdatePayload(record, docId);
    const signature = JSON.stringify(mutable);
    tasks.push(
      (async () => {
        try {
          await writeDocumentOptimized(
            path,
            ref,
            {
              ownerId: uid,
              id: docId,
              ...mutable,
              isDemo: Boolean(record.isDemo),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            {
              ...mutable,
              updatedAt: serverTimestamp(),
            },
            signature
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return new Set(nextMap.keys());
}

function sanitizeKhaasPalPhotoStr(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (
    trimmed.length <= 225000 &&
    /^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

function buildKhaasPalUpdatePayload(item: KhaasPalInvitation, docId: string) {
  const sentChan =
    item.sentChannel && ALLOWED_KP_CHANNELS.has(item.sentChannel) ? item.sentChannel : null;
  return {
    shareCode: truncateStr(item.shareCode || docId, 80, docId),
    experienceType: ALLOWED_KP_EXPERIENCE_TYPES.has(item.experienceType)
      ? item.experienceType
      : 'invitation',
    boxType: item.boxType === 'received' || item.boxType === 'draft' ? item.boxType : 'sent',
    category: ALLOWED_KP_CATEGORIES.has(item.category) ? item.category : 'custom',
    categoryLabel: truncateStr(item.categoryLabel, 64, 'Custom Invitation'),
    templateId: truncateStr(item.templateId, 64, 'custom-heartfelt-envelope'),
    templateName: truncateStr(item.templateName, 80, 'Heartfelt Keepsake Envelope'),
    interactionStyle: ALLOWED_KP_INTERACTIONS.has(item.interactionStyle)
      ? item.interactionStyle
      : 'open_envelope',
    themeColor: ALLOWED_KP_THEMES.has(item.themeColor) ? item.themeColor : 'lavender_peach',
    hostName: truncateStr(item.hostName, 100, 'VaaniSetu Host'),
    guestName: sanitizeNullableStr(item.guestName, 100),
    eventTitle: truncateStr(item.eventTitle, 140, 'Special Celebration'),
    eventDate: truncateStr(item.eventDate, 32, '2026-12-15'),
    eventTime: sanitizeNullableStr(item.eventTime, 32),
    venue: truncateStr(item.venue, 180, 'To be announced'),
    personalMessage: truncateStr(item.personalMessage, 1500, ''),
    additionalInfo: sanitizeNullableStr(item.additionalInfo, 400),
    photoDataUrl: sanitizeKhaasPalPhotoStr(item.photoDataUrl),
    photoCaption: sanitizeNullableStr(item.photoCaption, 140),
    recipientContact: sanitizeNullableStr(item.recipientContact, 140),
    sentChannel: sentChan,
    rsvpStatus: ALLOWED_KP_RSVP.has(item.rsvpStatus) ? item.rsvpStatus : 'pending',
    rsvpRespondedAt: sanitizeNullableStr(item.rsvpRespondedAt, 64),
    openedAt: sanitizeNullableStr(item.openedAt, 64),
    receivedDateLabel: truncateStr(item.receivedDateLabel, 64, 'Today'),
    isPinnedHomeNotification: Boolean(item.isPinnedHomeNotification),
    isHomeNotificationDismissed: Boolean(item.isHomeNotificationDismissed),
  };
}

export function subscribeKhaasPalItems(
  uid: string,
  onData: (items: KhaasPalInvitation[]) => void
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/khaasPalItems`;
  const q = query(collection(db, 'users', uid, 'khaasPalItems'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const nowIso = new Date().toISOString();
      const list: KhaasPalInvitation[] = snap.docs.map((d) => {
        const data = d.data();
        const docId = sanitizeId(String(data.id ?? d.id), 'kp');
        const sentChanRaw = typeof data.sentChannel === 'string' ? data.sentChannel : '';
        const record: KhaasPalInvitation = {
          id: docId,
          shareCode: String(data.shareCode ?? docId),
          experienceType: ALLOWED_KP_EXPERIENCE_TYPES.has(
            data.experienceType as KhaasPalExperienceType
          )
            ? (data.experienceType as KhaasPalExperienceType)
            : 'invitation',
          boxType:
            data.boxType === 'received' || data.boxType === 'draft' ? data.boxType : 'sent',
          category: ALLOWED_KP_CATEGORIES.has(data.category as KhaasPalCategoryId)
            ? (data.category as KhaasPalCategoryId)
            : 'custom',
          categoryLabel: String(data.categoryLabel ?? 'Special Invitation'),
          templateId: String(data.templateId ?? 'custom-heartfelt-envelope'),
          templateName: String(data.templateName ?? 'Heartfelt Keepsake Envelope'),
          interactionStyle: ALLOWED_KP_INTERACTIONS.has(
            data.interactionStyle as KhaasPalInteractionStyle
          )
            ? (data.interactionStyle as KhaasPalInteractionStyle)
            : 'open_envelope',
          themeColor: ALLOWED_KP_THEMES.has(data.themeColor as KhaasPalThemeColorId)
            ? (data.themeColor as KhaasPalThemeColorId)
            : 'lavender_peach',
          hostName: String(data.hostName ?? 'VaaniSetu Host'),
          guestName: typeof data.guestName === 'string' ? data.guestName : undefined,
          eventTitle: String(data.eventTitle ?? 'Special Celebration'),
          eventDate: String(data.eventDate ?? ''),
          eventTime: typeof data.eventTime === 'string' ? data.eventTime : undefined,
          venue: String(data.venue ?? ''),
          personalMessage: String(data.personalMessage ?? ''),
          additionalInfo:
            typeof data.additionalInfo === 'string' ? data.additionalInfo : undefined,
          photoDataUrl: sanitizeKhaasPalPhotoStr(data.photoDataUrl) ?? undefined,
          photoCaption: typeof data.photoCaption === 'string' ? data.photoCaption : undefined,
          recipientContact:
            typeof data.recipientContact === 'string' ? data.recipientContact : undefined,
          sentChannel: ALLOWED_KP_CHANNELS.has(
            sentChanRaw as 'vaanisetu' | 'link' | 'whatsapp' | 'email'
          )
            ? (sentChanRaw as 'vaanisetu' | 'link' | 'whatsapp' | 'email')
            : undefined,
          rsvpStatus: ALLOWED_KP_RSVP.has(data.rsvpStatus as KhaasPalRsvpStatus)
            ? (data.rsvpStatus as KhaasPalRsvpStatus)
            : 'pending',
          rsvpRespondedAt:
            typeof data.rsvpRespondedAt === 'string' ? data.rsvpRespondedAt : undefined,
          openedAt: typeof data.openedAt === 'string' ? data.openedAt : undefined,
          receivedDateLabel: String(data.receivedDateLabel ?? 'Today'),
          isPinnedHomeNotification: Boolean(data.isPinnedHomeNotification),
          isHomeNotificationDismissed: Boolean(data.isHomeNotificationDismissed),
          isDemo: Boolean(data.isDemo),
          createdAt: timestampToIso(data.createdAt, nowIso),
          updatedAt: timestampToIso(data.updatedAt, nowIso),
        };
        recordSnapshotDocState(
          `users/${uid}/khaasPalItems/${docId}`,
          true,
          JSON.stringify(buildKhaasPalUpdatePayload(record, docId))
        );
        return record;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncKhaasPalItemsToFirestore(
  uid: string,
  items: KhaasPalInvitation[],
  prevIds: Set<string>
): Promise<Set<string>> {
  if (!isFirestoreSessionReady(uid)) return prevIds;
  ensureTrackingUid(uid);
  const nextMap = new Map<string, KhaasPalInvitation>();
  for (const item of items) {
    nextMap.set(sanitizeId(item.id, 'kp'), item);
  }

  const tasks: Array<Promise<void>> = [];

  for (const oldId of prevIds) {
    if (!nextMap.has(oldId)) {
      const path = `users/${uid}/khaasPalItems/${oldId}`;
      tasks.push(
        (async () => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'khaasPalItems', oldId));
            clearDeletedDocState(path);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        })()
      );
    }
  }

  for (const [docId, record] of nextMap.entries()) {
    const path = `users/${uid}/khaasPalItems/${docId}`;
    const ref = doc(db, 'users', uid, 'khaasPalItems', docId);
    const mutable = buildKhaasPalUpdatePayload(record, docId);
    const signature = JSON.stringify(mutable);
    tasks.push(
      (async () => {
        try {
          await writeDocumentOptimized(
            path,
            ref,
            {
              ownerId: uid,
              id: docId,
              ...mutable,
              isDemo: Boolean(record.isDemo),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            {
              ...mutable,
              updatedAt: serverTimestamp(),
            },
            signature
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return new Set(nextMap.keys());
}

function buildUserActivityUpdatePayload(item: ActivityRecord, docId: string) {
  return {
    title: truncateStr(item.title, 140, 'Scheduled Activity'),
    category: ALLOWED_ACTIVITY_CATEGORIES.has(item.category)
      ? item.category
      : 'Other Activities',
    serviceProvider: truncateStr(item.serviceProvider, 120, 'Service Provider'),
    createdDateIso: truncateStr(item.createdDateIso, 32, new Date().toISOString().slice(0, 10)),
    scheduledDateIso: sanitizeNullableStr(item.scheduledDateIso, 32),
    scheduledTimeLabel: sanitizeNullableStr(item.scheduledTimeLabel, 32),
    deadlineIso: sanitizeNullableStr(item.deadlineIso, 32),
    requiredAction: truncateStr(item.requiredAction, 280, ''),
    status: ALLOWED_ACTIVITY_STATUSES.has(item.status) ? item.status : 'pending',
    notes: sanitizeNullableStr(item.notes, 500),
    sourceType: ALLOWED_ACTIVITY_SOURCE_TYPES.has(item.sourceType)
      ? item.sourceType
      : 'manual',
    sourceChannel: ALLOWED_ACTIVITY_CHANNELS.has(item.sourceChannel)
      ? item.sourceChannel
      : 'Manual',
    sourceMessageId: sanitizeNullableStr(item.sourceMessageId, 128),
    sourceMessageTitle: sanitizeNullableStr(item.sourceMessageTitle, 140),
    sourceFingerprint: truncateStr(item.sourceFingerprint || docId, 256, docId),
    deleted: Boolean(item.deleted),
    completedAt: sanitizeNullableStr(item.completedAt, 64),
  };
}

export function subscribeUserActivities(
  uid: string,
  onData: (items: ActivityRecord[]) => void
): Unsubscribe {
  ensureTrackingUid(uid);
  const path = `users/${uid}/activities`;
  const q = query(
    collection(db, 'users', uid, 'activities'),
    where('ownerId', '==', uid),
    limit(250)
  );
  return onSnapshot(
    q,
    (snap) => {
      const nowIso = new Date().toISOString();
      const list: ActivityRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const docId = sanitizeId(String(data.id ?? d.id), 'act');
        const record: ActivityRecord = {
          id: docId,
          title: String(data.title ?? 'Scheduled Activity'),
          category: ALLOWED_ACTIVITY_CATEGORIES.has(data.category as ActivityCategory)
            ? (data.category as ActivityCategory)
            : 'Other Activities',
          serviceProvider: String(data.serviceProvider ?? 'Service Provider'),
          createdDateIso: String(data.createdDateIso ?? nowIso.slice(0, 10)),
          scheduledDateIso: typeof data.scheduledDateIso === 'string' ? data.scheduledDateIso : null,
          scheduledTimeLabel:
            typeof data.scheduledTimeLabel === 'string' ? data.scheduledTimeLabel : null,
          deadlineIso: typeof data.deadlineIso === 'string' ? data.deadlineIso : null,
          requiredAction: String(data.requiredAction ?? ''),
          status: ALLOWED_ACTIVITY_STATUSES.has(data.status as ActivityLifecycleStatus)
            ? (data.status as ActivityLifecycleStatus)
            : 'pending',
          notes: typeof data.notes === 'string' ? data.notes : null,
          sourceType: ALLOWED_ACTIVITY_SOURCE_TYPES.has(data.sourceType as ActivitySourceType)
            ? (data.sourceType as ActivitySourceType)
            : 'manual',
          sourceChannel: ALLOWED_ACTIVITY_CHANNELS.has(
            data.sourceChannel as FinanceSourceChannel | 'Gmail Inbox'
          )
            ? (data.sourceChannel as FinanceSourceChannel | 'Gmail Inbox')
            : 'Manual',
          sourceMessageId:
            typeof data.sourceMessageId === 'string' ? data.sourceMessageId : null,
          sourceMessageTitle:
            typeof data.sourceMessageTitle === 'string' ? data.sourceMessageTitle : null,
          sourceFingerprint: String(data.sourceFingerprint ?? docId),
          isDemo: Boolean(data.isDemo),
          deleted: Boolean(data.deleted),
          completedAt: typeof data.completedAt === 'string' ? data.completedAt : null,
          createdAt: timestampToIso(data.createdAt, nowIso),
          updatedAt: timestampToIso(data.updatedAt, nowIso),
        };
        recordSnapshotDocState(
          `users/${uid}/activities/${docId}`,
          true,
          JSON.stringify(buildUserActivityUpdatePayload(record, docId))
        );
        return record;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncUserActivitiesToFirestore(
  uid: string,
  items: ActivityRecord[],
  prevIds: Set<string>
): Promise<Set<string>> {
  if (!isFirestoreSessionReady(uid)) return prevIds;
  ensureTrackingUid(uid);
  const nextMap = new Map<string, ActivityRecord>();
  for (const item of items.slice(0, 250)) {
    nextMap.set(sanitizeId(item.id, 'act'), item);
  }

  const tasks: Array<Promise<void>> = [];

  for (const oldId of prevIds) {
    if (!nextMap.has(oldId)) {
      const path = `users/${uid}/activities/${oldId}`;
      tasks.push(
        (async () => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'activities', oldId));
            clearDeletedDocState(path);
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        })()
      );
    }
  }

  for (const [docId, record] of nextMap.entries()) {
    const path = `users/${uid}/activities/${docId}`;
    const ref = doc(db, 'users', uid, 'activities', docId);
    const mutable = buildUserActivityUpdatePayload(record, docId);
    const signature = JSON.stringify(mutable);
    tasks.push(
      (async () => {
        try {
          await writeDocumentOptimized(
            path,
            ref,
            {
              ownerId: uid,
              id: docId,
              ...mutable,
              isDemo: Boolean(record.isDemo),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            {
              ...mutable,
              updatedAt: serverTimestamp(),
            },
            signature
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return new Set(nextMap.keys());
}


