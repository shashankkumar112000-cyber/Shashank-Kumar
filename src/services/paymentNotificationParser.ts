import type {
  DetectedNotificationTransaction,
  IncomingPaymentNotificationPayload,
  PaymentAppId,
  SpendingCategory,
} from '../types/vaani';

const SENSITIVE_AUTH_PATTERN =
  /\b(otp|one[\s-]?time[\s-]?password|upi\s*pin|mpin|atm\s*pin|cvv|password|passcode|verification\s*code|secret\s*code)\b/i;

const APP_DISPLAY_NAMES: Record<PaymentAppId, string> = {
  gpay: 'Google Pay',
  phonepe: 'PhonePe',
  paytm: 'Paytm',
  other: 'Other UPI App',
};

function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function detectPaymentApp(
  text: string,
  hintAppId?: PaymentAppId,
  packageName?: string
): { appId: PaymentAppId; appName: string } {
  if (packageName) {
    if (packageName === 'com.google.android.apps.nbu.paisa.user') {
      return { appId: 'gpay', appName: 'Google Pay' };
    }
    if (packageName === 'com.phonepe.app') {
      return { appId: 'phonepe', appName: 'PhonePe' };
    }
    if (packageName === 'net.one97.paytm') {
      return { appId: 'paytm', appName: 'Paytm' };
    }
  }

  const lower = text.toLowerCase();
  if (/\b(google\s*pay|gpay|g\s*pay|tez)\b/.test(lower)) {
    return { appId: 'gpay', appName: 'Google Pay' };
  }
  if (/\bphonepe\b/.test(lower)) {
    return { appId: 'phonepe', appName: 'PhonePe' };
  }
  if (/\bpaytm\b/.test(lower)) {
    return { appId: 'paytm', appName: 'Paytm' };
  }
  if (/\bbhim\b/.test(lower)) {
    return { appId: 'other', appName: 'BHIM UPI' };
  }
  if (/\bamazon\s*pay\b/.test(lower)) {
    return { appId: 'other', appName: 'Amazon Pay' };
  }
  if (/\bcred\b/.test(lower)) {
    return { appId: 'other', appName: 'CRED' };
  }

  const resolvedId = hintAppId ?? 'other';
  return { appId: resolvedId, appName: APP_DISPLAY_NAMES[resolvedId] };
}

function classifyTransactionCategory(text: string): SpendingCategory {
  const lower = text.toLowerCase();
  if (/zomato|swiggy|restaurant|dhaba|chai|tea|food|cafe|bakery|biryani|lunch|dinner/.test(lower)) {
    return 'Food';
  }
  if (/grocery|kirana|mart|bigbasket|blinkit|zepto|amazon|flipkart|store|pharmacy|medical|shop/.test(lower)) {
    return 'Shopping';
  }
  if (/uber|ola|rapido|auto|metro|irctc|train|bus|cab|fuel|petrol|ticket|travel/.test(lower)) {
    return 'Travel';
  }
  if (/electricity|water|gas|jio|airtel|vi\b|recharge|broadband|dth|bill|uppcl/.test(lower)) {
    return 'Bills';
  }
  return 'Transfers';
}

function extractAmount(text: string): number | null {
  const match = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!match?.[1]) return null;
  const parsed = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

function extractDirection(text: string): 'received' | 'spent' | 'unknown' {
  const lower = text.toLowerCase();
  const hasReceived = /\b(received|credited|deposited|cashback|refund)\b/.test(lower);
  const hasSpent = /\b(paid|sent|debited|spent|transferred\s+to|payment\s+of|completed\s+payment)\b/.test(
    lower
  );

  if (hasReceived && !hasSpent) return 'received';
  if (hasSpent && !hasReceived) return 'spent';
  // Handle "Money received from ..." vs "Paid to ..."
  if (/you\s+received|received\s+₹|received\s+rs/i.test(lower)) return 'received';
  if (/you\s+paid|paid\s+₹|paid\s+rs|sent\s+₹|sent\s+rs/i.test(lower)) return 'spent';
  return 'unknown';
}

function extractCounterparty(
  text: string,
  direction: 'received' | 'spent' | 'unknown'
): string | null {
  if (direction === 'spent') {
    const m = text.match(
      /(?:paid(?:\s+(?:₹|rs\.?|inr)\s*[\d,.]+)?\s+to|sent(?:\s+(?:₹|rs\.?|inr)\s*[\d,.]+)?\s+to|to)\s+([A-Za-z0-9][A-Za-z0-9\s.&'-]{1,42}?)(?:\s+(?:using|via|on|for|with|ref|utr|from|at)\b|[.,;(\n]|$)/i
    );
    if (m?.[1]) {
      const cleaned = m[1].trim();
      if (cleaned && !/^(google\s*pay|phonepe|paytm|upi)$/i.test(cleaned)) {
        return toTitleCase(cleaned);
      }
    }
  } else if (direction === 'received') {
    const m = text.match(
      /(?:received(?:\s+(?:₹|rs\.?|inr)\s*[\d,.]+)?\s+from|from)\s+([A-Za-z0-9][A-Za-z0-9\s.&'-]{1,42}?)(?:\s+(?:using|via|on|for|with|ref|utr|in|to)\b|[.,;(\n]|$)/i
    );
    if (m?.[1]) {
      const cleaned = m[1].trim();
      if (cleaned && !/^(google\s*pay|phonepe|paytm|upi)$/i.test(cleaned)) {
        return toTitleCase(cleaned);
      }
    }
  }
  return null;
}

function extractReferenceId(text: string): string | undefined {
  const m = text.match(/\b(?:upi\s*ref|ref(?:\s*no\.?|\s*id)?|utr|txn(?:\s*id)?)[:\s#-]*([A-Za-z0-9]{6,22})\b/i);
  return m?.[1]?.trim();
}

function extractDescription(text: string): string | undefined {
  const forMatch = text.match(/\bfor\s+([A-Za-z0-9\s,&'-]{2,40}?)(?:\s+(?:using|via|on|ref|utr)\b|[.,;\n]|$)/i);
  if (forMatch?.[1]) {
    return forMatch[1].trim();
  }
  return undefined;
}

function formatNotificationDate(timestampMs: number): {
  dateIso: string;
  dateLabel: string;
  timeLabel: string;
} {
  const dt = new Date(timestampMs);
  const year = dt.getFullYear();
  const monthNum = String(dt.getMonth() + 1).padStart(2, '0');
  const dayNum = String(dt.getDate()).padStart(2, '0');
  const dateIso = `${year}-${monthNum}-${dayNum}`;

  const dateLabel = dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeLabel = dt.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });

  return { dateIso, dateLabel, timeLabel };
}

export function buildNotificationFingerprint(params: {
  appId: PaymentAppId;
  amount: number | null;
  direction: 'received' | 'spent' | 'unknown';
  counterparty: string;
  dateIso: string;
  referenceId?: string;
  rawText: string;
}): string {
  if (params.referenceId) {
    return `ref::${params.appId}::${params.referenceId.toLowerCase()}`;
  }
  return [
    params.appId,
    params.direction,
    params.amount ?? 'na',
    params.counterparty.toLowerCase(),
    params.dateIso,
    params.rawText.trim().toLowerCase().slice(0, 80),
  ].join('::');
}

export function parsePaymentNotification(
  payload: IncomingPaymentNotificationPayload,
  options?: { isSampleTest?: boolean }
): DetectedNotificationTransaction | null {
  const combined = [payload.title, payload.body]
    .map((part) => (part ?? '').trim())
    .filter(Boolean)
    .join(' — ');

  if (!combined) return null;

  // Strict privacy filter: NEVER process OTPs, UPI PINs, passwords, CVVs, or auth alerts
  if (SENSITIVE_AUTH_PATTERN.test(combined)) {
    return null;
  }

  const amount = extractAmount(combined);
  const direction = extractDirection(combined);

  // Ignore non-payment promotional/chat notifications with neither currency nor transaction action
  if (amount === null && direction === 'unknown') {
    return null;
  }

  const { appId, appName } = detectPaymentApp(combined, payload.appId, payload.packageName);
  const counterparty = extractCounterparty(combined, direction);
  const referenceId = extractReferenceId(combined);
  const description = extractDescription(combined);
  const category = classifyTransactionCategory(combined);
  const timestampMs = payload.postedAtMs ?? Date.now();
  const { dateIso, dateLabel, timeLabel } = formatNotificationDate(timestampMs);

  const needsConfirmation =
    amount === null || direction === 'unknown' || counterparty === null;

  const resolvedCounterparty = counterparty ?? 'Needs confirmation';
  const fingerprint = buildNotificationFingerprint({
    appId,
    amount,
    direction,
    counterparty: resolvedCounterparty,
    dateIso,
    referenceId,
    rawText: combined,
  });

  return {
    id: `ntx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fingerprint,
    appId,
    appName,
    amount,
    direction,
    counterparty: resolvedCounterparty,
    category,
    dateIso,
    dateLabel,
    timeLabel,
    referenceId,
    description,
    sourceLabel: 'Detected from notification',
    rawNotificationText: combined,
    needsConfirmation,
    isSampleTest: Boolean(options?.isSampleTest),
  };
}
