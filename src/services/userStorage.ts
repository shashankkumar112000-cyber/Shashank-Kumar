import type {
  AudioDigestPreferences,
  ConnectedGmailAccount,
  HomeFeatureId,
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
          item.email.trim().length > 0
      )
      .map((item) => ({
        id: item.id,
        email: item.email.trim(),
        displayName: typeof item.displayName === 'string' ? item.displayName : undefined,
        slotName: typeof item.slotName === 'string' ? item.slotName : '[DEFAULT]',
        // Tokens are never persisted in localStorage; restored accounts prompt reconnect on refresh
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
    const safeMetadata = accounts.map((acc) => ({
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
