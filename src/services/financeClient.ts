import type {
  AutoPayMandate,
  AutoPayNotificationSettings,
  FinanceSourceChannel,
  MobileRechargeRecord,
  PaymentOfferRecord,
} from '../types/vaani';
import { getAuthMutationHeaders } from './authClient';

export interface BackendFinanceState {
  autoPayMandates: AutoPayMandate[];
  mobileRecharges: MobileRechargeRecord[];
  paymentOffers: PaymentOfferRecord[];
  autoPaySettings: AutoPayNotificationSettings;
  dismissedReminderKeys: string[];
}

export async function fetchBackendFinanceState(): Promise<BackendFinanceState | null> {
  try {
    const res = await fetch('/api/finance/state', {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendFinanceState;
  } catch {
    return null;
  }
}

export async function syncFinanceRecordsToBackend(params: {
  autoPayMandates: AutoPayMandate[];
  mobileRecharges: MobileRechargeRecord[];
  paymentOffers?: PaymentOfferRecord[];
}): Promise<BackendFinanceState | null> {
  try {
    const res = await fetch('/api/finance/sync', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthMutationHeaders(),
      body: JSON.stringify(params),
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendFinanceState;
  } catch {
    return null;
  }
}

export async function saveAutoPaySettingsToBackend(
  settings: AutoPayNotificationSettings
): Promise<AutoPayNotificationSettings | null> {
  try {
    const res = await fetch('/api/finance/autopay-settings', {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthMutationHeaders(),
      body: JSON.stringify(settings),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { settings?: AutoPayNotificationSettings };
    return data.settings ?? null;
  } catch {
    return null;
  }
}

export async function dismissFinanceReminderOnBackend(params: {
  dismissKey: string;
  reminderType: 'autopay' | 'recharge';
  relatedRecordId: string;
  targetDate: string;
}): Promise<boolean> {
  try {
    const res = await fetch('/api/finance/reminders/dismiss', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthMutationHeaders(),
      body: JSON.stringify(params),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function restoreFinanceReminderOnBackend(
  dismissKey: string
): Promise<boolean> {
  try {
    const res = await fetch('/api/finance/reminders/restore', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthMutationHeaders(),
      body: JSON.stringify({ dismissKey }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function parseFinanceMessageWithBackend(params: {
  rawText: string;
  sender?: string;
  dateIso?: string;
  channel?: FinanceSourceChannel;
}): Promise<{
  detectedType: 'autopay' | 'recharge' | 'offer' | 'none';
  mandate?: AutoPayMandate | null;
  recharge?: MobileRechargeRecord | null;
  offer?: PaymentOfferRecord | null;
} | null> {
  try {
    const res = await fetch('/api/finance/parse-message', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthMutationHeaders(),
      body: JSON.stringify(params),
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      detectedType: 'autopay' | 'recharge' | 'offer' | 'none';
      mandate?: AutoPayMandate | null;
      recharge?: MobileRechargeRecord | null;
      offer?: PaymentOfferRecord | null;
    };
  } catch {
    return null;
  }
}
