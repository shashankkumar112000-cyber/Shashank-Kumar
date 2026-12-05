import type {
  ActivityRecord,
  AudioDigestPreferences,
  AutoPayMandate,
  AutoPayNotificationSettings,
  ConnectedGmailAccount,
  GmailEmailItem,
  HomeFeatureId,
  IngestedFinanceMessage,
  KhaasPalInvitation,
  MobileRechargeRecord,
  PaymentOfferRecord,
  SmartExpenseTrackingState,
} from '../types/vaani';

const HIDDEN_FEATURES_PREFIX = 'vaanisetu_hidden_features_v1';
const SMART_EXPENSE_PREFIX = 'vaanisetu_smart_expense_v1';
const GMAIL_ACCOUNTS_STORAGE_KEY = 'vaanisetu_gmail_accounts_v1';
const AUDIO_DIGEST_PREFS_PREFIX = 'vaanisetu_audio_digest_prefs_v1';
const AUDIO_DIGEST_PLAYED_PREFIX = 'vaanisetu_audio_digest_played_v1';

export function getDefaultSmartExpenseState(): SmartExpenseTrackingState {
  return {
    enabledApps: {
      gpay: false,
      phonepe: false,
      paytm: false,
      other: false,
    },
    trackingPaused: false,
    consentAccepted: false,
    transactions: [],
  };
}

export function getUserStorageScope(userUid: string | null, email?: string): string {
  if (userUid && userUid.trim()) {
    return `uid_${userUid.trim()}`;
  }
  if (email && email.trim()) {
    return `email_${email.trim().toLowerCase()}`;
  }
  return 'guest';
}

export function loadHiddenFeaturesForUser(scope: string): string[] {
  try {
    const raw = window.localStorage.getItem(`${HIDDEN_FEATURES_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export function saveHiddenFeaturesForUser(scope: string, featureIds: string[]): void {
  try {
    const unique = Array.from(new Set(featureIds));
    window.localStorage.setItem(
      `${HIDDEN_FEATURES_PREFIX}::${scope}`,
      JSON.stringify(unique)
    );
  } catch {
    // Ignore storage quota issues
  }
}

const DASHBOARD_ORDER_PREFIX = 'vaanisetu_dashboard_order_v1';

export function loadDashboardOrderForUser(scope: string): string[] {
  try {
    const raw = window.localStorage.getItem(`${DASHBOARD_ORDER_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: string[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim().slice(0, 80);
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
      if (out.length >= 60) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function saveDashboardOrderForUser(scope: string, order: string[]): void {
  try {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const item of order) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim().slice(0, 80);
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
      if (out.length >= 60) break;
    }
    window.localStorage.setItem(
      `${DASHBOARD_ORDER_PREFIX}::${scope}`,
      JSON.stringify(out)
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadSmartExpenseStateForUser(scope: string): SmartExpenseTrackingState {
  const defaults = getDefaultSmartExpenseState();
  try {
    const raw = window.localStorage.getItem(`${SMART_EXPENSE_PREFIX}::${scope}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SmartExpenseTrackingState>;
    return {
      enabledApps: {
        ...defaults.enabledApps,
        ...(parsed.enabledApps ?? {}),
      },
      trackingPaused: Boolean(parsed.trackingPaused),
      consentAccepted: Boolean(parsed.consentAccepted),
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
  } catch {
    return defaults;
  }
}

export function saveSmartExpenseStateForUser(
  scope: string,
  state: SmartExpenseTrackingState
): void {
  try {
    window.localStorage.setItem(
      `${SMART_EXPENSE_PREFIX}::${scope}`,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadConnectedGmailAccounts(): ConnectedGmailAccount[] {
  try {
    const raw = window.localStorage.getItem(GMAIL_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Partial<ConnectedGmailAccount> & { id: string; email: string } =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.email === 'string' &&
          item.email.trim().length > 0 &&
          item.slotName !== 'oauth_backend'
      )
      .map((item) => ({
        id: item.id,
        email: item.email.trim(),
        displayName: typeof item.displayName === 'string' ? item.displayName : undefined,
        slotName: typeof item.slotName === 'string' ? item.slotName : '[DEFAULT]',
        status: 'session_expired',
        isLoading: false,
        error: null,
        emailCount: typeof item.emailCount === 'number' ? item.emailCount : 0,
        newsletterCount:
          typeof item.newsletterCount === 'number' ? item.newsletterCount : 0,
        lastSyncedAtIso:
          typeof item.lastSyncedAtIso === 'string' ? item.lastSyncedAtIso : undefined,
        lastSyncedLabel:
          typeof item.lastSyncedLabel === 'string' ? item.lastSyncedLabel : undefined,
        connectedAtIso:
          typeof item.connectedAtIso === 'string'
            ? item.connectedAtIso
            : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

export function saveConnectedGmailAccounts(accounts: ConnectedGmailAccount[]): void {
  try {
    const safeMetadata = accounts
      .filter((acc) => acc.slotName !== 'oauth_backend')
      .map((acc) => ({
        id: acc.id,
        email: acc.email,
        displayName: acc.displayName,
        slotName: acc.slotName,
        emailCount: acc.emailCount,
        newsletterCount: acc.newsletterCount,
        lastSyncedAtIso: acc.lastSyncedAtIso,
        lastSyncedLabel: acc.lastSyncedLabel,
        connectedAtIso: acc.connectedAtIso,
      }));
    window.localStorage.setItem(
      GMAIL_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(safeMetadata)
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function getDefaultAudioDigestPreferences(): AudioDigestPreferences {
  return {
    selectedFeatureIds: ['messages', 'updates', 'deadlines', 'money_summary'],
    listeningMode: 'new_only',
    announceEmptySections: false,
  };
}

export function loadAudioDigestPrefsForUser(scope: string): AudioDigestPreferences {
  const defaults = getDefaultAudioDigestPreferences();
  try {
    const raw = window.localStorage.getItem(`${AUDIO_DIGEST_PREFS_PREFIX}::${scope}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AudioDigestPreferences>;
    const selectedFeatureIds = Array.isArray(parsed.selectedFeatureIds)
      ? parsed.selectedFeatureIds.filter(
          (item): item is HomeFeatureId => typeof item === 'string' && item.trim().length > 0
        )
      : defaults.selectedFeatureIds;
    const listeningMode =
      parsed.listeningMode === 'all' || parsed.listeningMode === 'new_only'
        ? parsed.listeningMode
        : defaults.listeningMode;
    return {
      selectedFeatureIds: Array.from(new Set(selectedFeatureIds)),
      listeningMode,
      announceEmptySections: Boolean(parsed.announceEmptySections),
    };
  } catch {
    return defaults;
  }
}

export function saveAudioDigestPrefsForUser(
  scope: string,
  prefs: AudioDigestPreferences
): void {
  try {
    const normalized: AudioDigestPreferences = {
      selectedFeatureIds: Array.from(new Set(prefs.selectedFeatureIds)),
      listeningMode: prefs.listeningMode === 'all' ? 'all' : 'new_only',
      announceEmptySections: Boolean(prefs.announceEmptySections),
    };
    window.localStorage.setItem(
      `${AUDIO_DIGEST_PREFS_PREFIX}::${scope}`,
      JSON.stringify(normalized)
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadAudioDigestPlayedIdsForUser(scope: string): string[] {
  try {
    const raw = window.localStorage.getItem(`${AUDIO_DIGEST_PLAYED_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export function saveAudioDigestPlayedIdsForUser(scope: string, playedIds: string[]): void {
  try {
    const uniqueRecent = Array.from(new Set(playedIds)).slice(0, 500);
    window.localStorage.setItem(
      `${AUDIO_DIGEST_PLAYED_PREFIX}::${scope}`,
      JSON.stringify(uniqueRecent)
    );
  } catch {
    // Ignore storage quota issues
  }
}

const PINNED_HOME_MESSAGE_PREFIX = 'vaanisetu_pinned_home_message_v1';
export const DEFAULT_PINNED_HOME_MESSAGE_ID = 'msg-irctc-ticket';

export function loadPinnedHomeMessageIdForUser(scope: string): string | null {
  try {
    const raw = window.localStorage.getItem(`${PINNED_HOME_MESSAGE_PREFIX}::${scope}`);
    if (raw === null) {
      return DEFAULT_PINNED_HOME_MESSAGE_ID;
    }
    const parsed = JSON.parse(raw);
    return typeof parsed === 'string' && parsed.trim().length > 0 ? parsed : null;
  } catch {
    return DEFAULT_PINNED_HOME_MESSAGE_ID;
  }
}

export function savePinnedHomeMessageIdForUser(
  scope: string,
  messageId: string | null
): void {
  try {
    window.localStorage.setItem(
      `${PINNED_HOME_MESSAGE_PREFIX}::${scope}`,
      JSON.stringify(messageId)
    );
  } catch {
    // Ignore storage quota issues
  }
}

const HIDDEN_OFFERS_PREFIX = 'vaanisetu_hidden_offers_v1';
const READ_NEWSLETTERS_PREFIX = 'vaanisetu_read_newsletters_v1';

export function loadHiddenOfferIdsForUser(scope: string): string[] {
  try {
    const raw = window.localStorage.getItem(`${HIDDEN_OFFERS_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(
          new Set(
            parsed.filter(
              (item): item is string => typeof item === 'string' && item.trim().length > 0
            )
          )
        ).slice(0, 200)
      : [];
  } catch {
    return [];
  }
}

export function saveHiddenOfferIdsForUser(scope: string, offerIds: string[]): void {
  try {
    const unique = Array.from(
      new Set(offerIds.filter((id) => typeof id === 'string' && id.trim().length > 0))
    ).slice(0, 200);
    window.localStorage.setItem(
      `${HIDDEN_OFFERS_PREFIX}::${scope}`,
      JSON.stringify(unique)
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadReadNewsletterIdsForUser(scope: string): string[] {
  try {
    const raw = window.localStorage.getItem(`${READ_NEWSLETTERS_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(
          new Set(
            parsed.filter(
              (item): item is string => typeof item === 'string' && item.trim().length > 0
            )
          )
        ).slice(0, 500)
      : [];
  } catch {
    return [];
  }
}

export function saveReadNewsletterIdsForUser(scope: string, newsletterIds: string[]): void {
  try {
    const unique = Array.from(
      new Set(newsletterIds.filter((id) => typeof id === 'string' && id.trim().length > 0))
    ).slice(0, 500);
    window.localStorage.setItem(
      `${READ_NEWSLETTERS_PREFIX}::${scope}`,
      JSON.stringify(unique)
    );
  } catch {
    // Ignore storage quota issues
  }
}

const AUTOPAY_SETTINGS_PREFIX = 'vaanisetu_autopay_settings_v1';
const DISMISSED_FINANCE_REMINDERS_PREFIX = 'vaanisetu_dismissed_finance_reminders_v1';
const INGESTED_FINANCE_MSGS_PREFIX = 'vaanisetu_ingested_finance_msgs_v1';
const AUTOPAY_MANDATES_PREFIX = 'vaanisetu_autopay_mandates_v1';
const MOBILE_RECHARGES_PREFIX = 'vaanisetu_mobile_recharges_v1';
const PAYMENT_OFFERS_PREFIX = 'vaanisetu_payment_offers_v1';

export function getDefaultAutoPaySettings(): AutoPayNotificationSettings {
  return {
    preset: '2',
    daysBefore: 2,
  };
}

export function loadAutoPaySettingsForUser(scope: string): AutoPayNotificationSettings {
  const defaults = getDefaultAutoPaySettings();
  try {
    const raw = window.localStorage.getItem(`${AUTOPAY_SETTINGS_PREFIX}::${scope}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AutoPayNotificationSettings>;
    const daysNum = Number(parsed.daysBefore);
    const daysBefore = Number.isFinite(daysNum)
      ? Math.max(1, Math.min(60, Math.round(daysNum)))
      : defaults.daysBefore;
    const preset =
      parsed.preset === '2' ||
      parsed.preset === '3' ||
      parsed.preset === '5' ||
      parsed.preset === '7' ||
      parsed.preset === 'custom'
        ? parsed.preset
        : 'custom';
    return { preset, daysBefore };
  } catch {
    return defaults;
  }
}

export function saveAutoPaySettingsForUser(
  scope: string,
  settings: AutoPayNotificationSettings
): void {
  try {
    const daysBefore = Math.max(1, Math.min(60, Math.round(settings.daysBefore || 2)));
    const preset =
      settings.preset === '2' ||
      settings.preset === '3' ||
      settings.preset === '5' ||
      settings.preset === '7' ||
      settings.preset === 'custom'
        ? settings.preset
        : 'custom';
    window.localStorage.setItem(
      `${AUTOPAY_SETTINGS_PREFIX}::${scope}`,
      JSON.stringify({ preset, daysBefore })
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadDismissedFinanceReminderKeysForUser(scope: string): string[] {
  try {
    const raw = window.localStorage.getItem(
      `${DISMISSED_FINANCE_REMINDERS_PREFIX}::${scope}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(
          new Set(
            parsed.filter(
              (item): item is string => typeof item === 'string' && item.trim().length > 0
            )
          )
        ).slice(0, 200)
      : [];
  } catch {
    return [];
  }
}

export function saveDismissedFinanceReminderKeysForUser(
  scope: string,
  keys: string[]
): void {
  try {
    const unique = Array.from(
      new Set(keys.filter((k) => typeof k === 'string' && k.trim().length > 0))
    ).slice(0, 200);
    window.localStorage.setItem(
      `${DISMISSED_FINANCE_REMINDERS_PREFIX}::${scope}`,
      JSON.stringify(unique)
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadIngestedFinanceMessagesForUser(scope: string): IngestedFinanceMessage[] {
  try {
    const raw = window.localStorage.getItem(`${INGESTED_FINANCE_MSGS_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as IngestedFinanceMessage[]).slice(0, 200) : [];
  } catch {
    return [];
  }
}

export function saveIngestedFinanceMessagesForUser(
  scope: string,
  items: IngestedFinanceMessage[]
): void {
  try {
    window.localStorage.setItem(
      `${INGESTED_FINANCE_MSGS_PREFIX}::${scope}`,
      JSON.stringify(items.slice(0, 200))
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadStoredAutoPayMandatesForUser(scope: string): AutoPayMandate[] {
  try {
    const raw = window.localStorage.getItem(`${AUTOPAY_MANDATES_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AutoPayMandate[]).slice(0, 200) : [];
  } catch {
    return [];
  }
}

export function saveStoredAutoPayMandatesForUser(
  scope: string,
  mandates: AutoPayMandate[]
): void {
  try {
    window.localStorage.setItem(
      `${AUTOPAY_MANDATES_PREFIX}::${scope}`,
      JSON.stringify(mandates.slice(0, 200))
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadStoredMobileRechargesForUser(scope: string): MobileRechargeRecord[] {
  try {
    const raw = window.localStorage.getItem(`${MOBILE_RECHARGES_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MobileRechargeRecord[]).slice(0, 200) : [];
  } catch {
    return [];
  }
}

export function saveStoredMobileRechargesForUser(
  scope: string,
  recharges: MobileRechargeRecord[]
): void {
  try {
    window.localStorage.setItem(
      `${MOBILE_RECHARGES_PREFIX}::${scope}`,
      JSON.stringify(recharges.slice(0, 200))
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadStoredPaymentOffersForUser(scope: string): PaymentOfferRecord[] {
  try {
    const raw = window.localStorage.getItem(`${PAYMENT_OFFERS_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PaymentOfferRecord[]).slice(0, 200) : [];
  } catch {
    return [];
  }
}

export function saveStoredPaymentOffersForUser(
  scope: string,
  offers: PaymentOfferRecord[]
): void {
  try {
    window.localStorage.setItem(
      `${PAYMENT_OFFERS_PREFIX}::${scope}`,
      JSON.stringify(offers.slice(0, 200))
    );
  } catch {
    // Ignore storage quota issues
  }
}

const SAVED_MESSAGES_PREFIX = 'vaanisetu_saved_messages_v1';
const MANUAL_SPAM_PREFIX = 'vaanisetu_manual_spam_v1';
const RESTORED_NON_SPAM_PREFIX = 'vaanisetu_restored_non_spam_v1';
const DELETED_MESSAGES_PREFIX = 'vaanisetu_deleted_messages_v1';

function loadBoundedIdList(prefix: string, scope: string, maxItems = 500): string[] {
  try {
    const raw = window.localStorage.getItem(`${prefix}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(
          new Set(
            parsed.filter(
              (item): item is string => typeof item === 'string' && item.trim().length > 0
            )
          )
        ).slice(0, maxItems)
      : [];
  } catch {
    return [];
  }
}

function saveBoundedIdList(
  prefix: string,
  scope: string,
  ids: string[],
  maxItems = 500
): void {
  try {
    const unique = Array.from(
      new Set(ids.filter((id) => typeof id === 'string' && id.trim().length > 0))
    ).slice(0, maxItems);
    window.localStorage.setItem(`${prefix}::${scope}`, JSON.stringify(unique));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadSavedMessageIdsForUser(scope: string): string[] {
  return loadBoundedIdList(SAVED_MESSAGES_PREFIX, scope);
}

export function saveSavedMessageIdsForUser(scope: string, ids: string[]): void {
  saveBoundedIdList(SAVED_MESSAGES_PREFIX, scope, ids);
}

export function loadManualSpamIdsForUser(scope: string): string[] {
  return loadBoundedIdList(MANUAL_SPAM_PREFIX, scope);
}

export function saveManualSpamIdsForUser(scope: string, ids: string[]): void {
  saveBoundedIdList(MANUAL_SPAM_PREFIX, scope, ids);
}

export function loadRestoredNonSpamIdsForUser(scope: string): string[] {
  return loadBoundedIdList(RESTORED_NON_SPAM_PREFIX, scope);
}

export function saveRestoredNonSpamIdsForUser(scope: string, ids: string[]): void {
  saveBoundedIdList(RESTORED_NON_SPAM_PREFIX, scope, ids);
}

export function loadDeletedMessageIdsForUser(scope: string): string[] {
  return loadBoundedIdList(DELETED_MESSAGES_PREFIX, scope);
}

export function saveDeletedMessageIdsForUser(scope: string, ids: string[]): void {
  saveBoundedIdList(DELETED_MESSAGES_PREFIX, scope, ids);
}

const SAVED_GMAIL_SNAPSHOTS_PREFIX = 'vaanisetu_saved_gmail_snapshots_v1';

export function loadSavedGmailSnapshotsForUser(
  scope: string
): Record<string, GmailEmailItem> {
  try {
    const raw = window.localStorage.getItem(`${SAVED_GMAIL_SNAPSHOTS_PREFIX}::${scope}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, GmailEmailItem> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (
        val &&
        typeof val === 'object' &&
        typeof (val as GmailEmailItem).id === 'string' &&
        typeof (val as GmailEmailItem).subject === 'string'
      ) {
        clean[key] = val as GmailEmailItem;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveSavedGmailSnapshotsForUser(
  scope: string,
  snapshots: Record<string, GmailEmailItem>
): void {
  try {
    const entries = Object.entries(snapshots).slice(0, 100);
    const trimmed: Record<string, GmailEmailItem> = {};
    for (const [key, item] of entries) {
      trimmed[key] = {
        ...item,
        htmlBody:
          item.htmlBody && item.htmlBody.length > 16000
            ? item.htmlBody.slice(0, 16000)
            : item.htmlBody,
        textBody:
          item.textBody && item.textBody.length > 12000
            ? item.textBody.slice(0, 12000)
            : item.textBody,
      };
    }
    window.localStorage.setItem(
      `${SAVED_GMAIL_SNAPSHOTS_PREFIX}::${scope}`,
      JSON.stringify(trimmed)
    );
  } catch {
    // Ignore storage quota issues
  }
}

const KHAAS_PAL_ITEMS_PREFIX = 'vaanisetu_khaas_pal_items_v1';

export function loadKhaasPalItemsForUser(scope: string): KhaasPalInvitation[] {
  try {
    const raw = window.localStorage.getItem(`${KHAAS_PAL_ITEMS_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is KhaasPalInvitation =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as KhaasPalInvitation).id === 'string' &&
          typeof (item as KhaasPalInvitation).eventTitle === 'string'
      )
      .slice(0, 200);
  } catch {
    return [];
  }
}

export function saveKhaasPalItemsForUser(
  scope: string,
  items: KhaasPalInvitation[]
): void {
  try {
    window.localStorage.setItem(
      `${KHAAS_PAL_ITEMS_PREFIX}::${scope}`,
      JSON.stringify(items.slice(0, 200))
    );
  } catch {
    // Ignore storage quota issues
  }
}

const USER_ACTIVITIES_PREFIX = 'vaanisetu_user_activities_v1';
const DISMISSED_ACTIVITY_REMINDERS_PREFIX = 'vaanisetu_dismissed_activity_reminders_v1';

export function loadUserActivitiesForUser(scope: string): ActivityRecord[] {
  try {
    const raw = window.localStorage.getItem(`${USER_ACTIVITIES_PREFIX}::${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ActivityRecord =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as ActivityRecord).id === 'string' &&
          typeof (item as ActivityRecord).title === 'string'
      )
      .slice(0, 250);
  } catch {
    return [];
  }
}

export function saveUserActivitiesForUser(
  scope: string,
  items: ActivityRecord[]
): void {
  try {
    window.localStorage.setItem(
      `${USER_ACTIVITIES_PREFIX}::${scope}`,
      JSON.stringify(items.slice(0, 250))
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadDismissedActivityReminderKeysForUser(scope: string): string[] {
  return loadBoundedIdList(DISMISSED_ACTIVITY_REMINDERS_PREFIX, scope, 200);
}

export function saveDismissedActivityReminderKeysForUser(
  scope: string,
  keys: string[]
): void {
  saveBoundedIdList(DISMISSED_ACTIVITY_REMINDERS_PREFIX, scope, keys, 200);
}


