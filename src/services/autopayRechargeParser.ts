import type {
  AutoPayMandate,
  AutoPayMandateStatus,
  AutoPayNotificationSettings,
  AutoPayPaymentStatus,
  DetectedNotificationTransaction,
  FinanceReminderRecord,
  FinanceSourceChannel,
  IngestedFinanceMessage,
  LanguageCode,
  MobileRechargeRecord,
  SmsConnectionMode,
  VaaniMessage,
} from '../types/vaani';

export interface FinanceSmsInput {
  id: string;
  rawText: string;
  sender: string;
  dateIso: string;
  channel: FinanceSourceChannel;
  sourceMessageId?: string;
  isDemo: boolean;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const DISPLAY_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getLocalTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(iso: string | null | undefined): iso is string {
  if (!iso || typeof iso !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function addDaysIso(dateIso: string, days: number): string {
  if (!isValidIsoDate(dateIso)) return dateIso;
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function diffDaysIso(targetIso: string, fromIso: string): number {
  if (!isValidIsoDate(targetIso) || !isValidIsoDate(fromIso)) return 0;
  const [ty, tm, td] = targetIso.split('-').map(Number);
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const tMs = Date.UTC(ty, tm - 1, td);
  const fMs = Date.UTC(fy, fm - 1, fd);
  return Math.round((tMs - fMs) / 86400000);
}

export function formatFinanceDate(dateIso: string | null | undefined): string {
  if (!isValidIsoDate(dateIso)) return 'Not available';
  const [y, m, d] = dateIso.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${DISPLAY_MONTHS[m - 1]} ${y}`;
}

export function formatFinanceInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return 'Not available';
  }
  const hasDecimals = Math.round(amount * 100) % 100 !== 0;
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function parseAnyDateToIso(
  raw: string,
  fallbackIso?: string
): string | null {
  if (!raw || typeof raw !== 'string') return fallbackIso ?? null;

  // 1. YYYY-MM-DD
  const isoMatch = raw.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    const candidate = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    if (isValidIsoDate(candidate)) return candidate;
  }

  // 2. DD Month YYYY or DD Mon YYYY or DDMonYY (e.g. "1 December 2026", "01 Dec 2026", "22Nov26")
  const namedMatch = raw.match(
    /\b(\d{1,2})[\s-]*([A-Za-z]{3,9})[\s,-]*(\d{2,4})\b/i
  );
  if (namedMatch) {
    const dayNum = Number(namedMatch[1]);
    const monKey = namedMatch[2].toLowerCase();
    const mon = MONTH_MAP[monKey];
    let yearNum = Number(namedMatch[3]);
    if (yearNum < 100) yearNum += 2000;
    if (mon && dayNum >= 1 && dayNum <= 31) {
      const candidate = `${yearNum}-${mon}-${String(dayNum).padStart(2, '0')}`;
      if (isValidIsoDate(candidate)) return candidate;
    }
  }

  // 3. DD/MM/YYYY or DD-MM-YYYY
  const slashMatch = raw.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (slashMatch) {
    const dayNum = Number(slashMatch[1]);
    const monNum = Number(slashMatch[2]);
    let yearNum = Number(slashMatch[3]);
    if (yearNum < 100) yearNum += 2000;
    if (monNum >= 1 && monNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      const candidate = `${yearNum}-${String(monNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      if (isValidIsoDate(candidate)) return candidate;
    }
  }

  return fallbackIso ?? null;
}

export function extractMaskedMobileNumber(text: string): string | null {
  // Already masked e.g. XXXXXX4321 or ****4321 or 98XXXXXX21
  const preMasked = text.match(
    /(?:mobile|number|no\.?|mob|jio|airtel|vi|bsnl)?\s*(?:\+?91[-\s]?)?\b([Xx*]{4,8}\d{2,4}|\d{2}[Xx*]{4,6}\d{2,4})\b/
  );
  if (preMasked?.[1]) {
    const clean = preMasked[1].toUpperCase();
    const tail = clean.slice(-4);
    if (/^\d{4}$/.test(tail)) {
      return `XXXXXX${tail}`;
    }
    return clean;
  }

  // Full 10-digit Indian mobile number -> strictly mask first 6 digits
  const fullNum = text.match(/(?:\+?91[-\s]?)?\b([6-9]\d{9})\b/);
  if (fullNum?.[1]) {
    return `XXXXXX${fullNum[1].slice(-4)}`;
  }
  return null;
}

export function maskMobileNumbersInText(text: string): string {
  return text.replace(
    /(\+?91[-\s]?)?\b([6-9]\d{5})(\d{4})\b/g,
    (_m, _cc, _head, tail: string) => `XXXXXX${tail}`
  );
}

export function stableHashId(prefix: string, input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const normalized = input.trim().toLowerCase().replace(/\s+/g, ' ');
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(36);
  const p2 = (h2 >>> 0).toString(36);
  return `${prefix}_${p1}${p2}`;
}

function buildSourceFingerprint(channel: string, rawText: string, dateIso: string): string {
  const norm = maskMobileNumbersInText(rawText)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return stableHashId('fp', `${channel}|${dateIso}|${norm}`);
}

function hasOtpOrSensitiveSecret(text: string): boolean {
  return /\b(otp|one[\s-]?time[\s-]?password|upi\s*pin|mpin|atm\s*pin|cvv|verification\s*code|secret\s*code)\b/i.test(
    text
  );
}

function parseCurrencyNumber(raw: string): number | null {
  const n = Number(raw.replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function extractAutoPayAmounts(text: string): {
  amount: number | null;
  mandateLimit: number | null;
} {
  let mandateLimit: number | null = null;
  let amount: number | null = null;

  const limitMatch = text.match(
    /(?:max(?:imum)?\s*(?:amount|limit)|mandate\s*limit|upper\s*limit|limit\s*(?:is|of)|up\s*to)\s*(?:is|of|:)?\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (limitMatch?.[1]) {
    mandateLimit = parseCurrencyNumber(limitMatch[1]);
  }

  const explicitDebitMatch = text.match(
    /(?:debit(?:ed)?\s*(?:of|by|amount)?|payment\s*(?:of|for)?|auto-?debit\s*(?:of|for)?|charge(?:d)?\s*(?:of)?|installment\s*(?:of)?)\s*(?:is|of|:)?\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (explicitDebitMatch?.[1]) {
    amount = parseCurrencyNumber(explicitDebitMatch[1]);
  }

  if (amount === null && mandateLimit === null) {
    const genericMatch = text.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
    if (genericMatch?.[1]) {
      amount = parseCurrencyNumber(genericMatch[1]);
    }
  } else if (amount === null && mandateLimit !== null) {
    // Look for a second currency value outside the limit phrase
    const allMatches = Array.from(
      text.matchAll(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/gi)
    )
      .map((m) => parseCurrencyNumber(m[1]))
      .filter((v): v is number => v !== null);
    if (allMatches.length >= 2) {
      const different = allMatches.find((v) => v !== mandateLimit);
      if (different !== undefined) amount = different;
    }
  }

  return { amount, mandateLimit };
}

function cleanServiceName(raw: string): string {
  return raw
    .replace(/\b(upi\s*)?auto-?pay\b/gi, '')
    .replace(/\be?-?mandate\b/gi, '')
    .replace(/\bstanding\s*instruction\b/gi, '')
    .replace(/\bsubscription\s*(?:plan)?\b/gi, 'Subscription')
    .replace(/\b(?:via|using|through|from|with)\b.*$/i, '')
    .replace(/[\s:.,-]+$/g, '')
    .replace(/^[\s:.,-]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractAutoPayServiceName(text: string, sender: string): string {
  const patterns: RegExp[] = [
    /(?:mandate|autopay|auto-pay|auto pay|standing instruction)\s+(?:successfully\s+)?(?:registered|activated|created|approved|enabled|cancelled|canceled|revoked|paused|mandate)?\s*(?:for|to|at)\s+([A-Za-z0-9&.+_\s-]{2,50}?)(?=\s+(?:has\s+been|is|was|on|with|max|amount|limit|via|through|successfully|registered|cancelled|canceled|revoked|paused|of|completed|succeeded|failed|bounced|scheduled|will)\b|[.,;(]|$)/i,
    /mandate\s+for\s+([A-Za-z0-9&.+_\s-]{2,50}?)(?=\s+(?:has\s+been|is|was|on|with|max|amount|limit|via|through|successfully|registered|cancelled|canceled|revoked|paused)\b|[.,;(]|$)/i,
    /(?:autopay|auto-pay|auto pay|standing instruction)\s+(?:mandate\s+)?(?:for|to|at)\s+([A-Za-z0-9&.+_\s-]{2,50}?)(?=\s+(?:has\s+been|is|was|on|of|via|completed|succeeded|failed|bounced|cancelled|canceled|revoked|scheduled|will)\b|[.,;(]|$)/i,
    /(?:debited|will be debited|scheduled|payment|renewal|charge)\s+(?:(?:of|by)\s+(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d{1,2})?\s+)?(?:for|to)\s+([A-Za-z0-9&.+_\s-]{2,50}?)(?=\s+(?:on|of|via|through|has|is|succeeded|completed|failed|bounced|using|with)\b|[.,;(]|$)/i,
    /(?:paid to|sent to)\s+([A-Za-z0-9&.+_\s-]{2,50}?)(?=\s+(?:via|ref|on|\()|[.,;]|$)/i,
  ];

  for (const rx of patterns) {
    const m = text.match(rx);
    if (m?.[1]) {
      const cleaned = cleanServiceName(m[1]);
      if (cleaned.length >= 2) return cleaned;
    }
  }

  const cleanedSender = sender.replace(/\([^)]*\)/g, '').trim();
  return cleanedSender || 'AutoPay Service';
}

function extractPaymentFrequency(text: string): string | null {
  const lower = text.toLowerCase();
  if (/\bmonthly\b|\bevery month\b|\bper month\b|\/month\b/.test(lower)) return 'Monthly';
  if (/\bquarterly\b|\bevery 3 months\b/.test(lower)) return 'Quarterly';
  if (/\byearly\b|\bannually\b|\bannual\b|\bevery year\b/.test(lower)) return 'Yearly';
  if (/\bweekly\b|\bevery week\b/.test(lower)) return 'Weekly';
  if (/\bbi-?weekly\b|\bfortnightly\b/.test(lower)) return 'Bi-weekly';
  if (/\bas presented\b/.test(lower)) return 'As presented';
  return null;
}

function extractPaymentMethod(text: string): string | null {
  const methodLabel = text.match(
    /(?:payment\s*method|via|through|from)\s*:?\s*([A-Za-z0-9\s()/-]*?(?:UPI\s*AutoPay|UPI|Credit\s*Card|Debit\s*Card|Bank\s*Account|A\/c\s*[X\d]+|NetBanking|NACH|Wallet)[A-Za-z0-9\s()/-]*?)(?=[.,;]|$)/i
  );
  if (methodLabel?.[1]) {
    return methodLabel[1].replace(/\s+/g, ' ').trim();
  }
  if (/upi\s*auto-?pay/i.test(text)) return 'UPI AutoPay';
  if (/credit\s*card/i.test(text)) return 'Credit Card';
  if (/debit\s*card/i.test(text)) return 'Debit Card';
  if (/\bupi\b/i.test(text)) return 'UPI';
  if (/\bnach\b|\be-?mandate\b/i.test(text)) return 'Bank Mandate';
  return null;
}

function extractAutoPayNextDate(text: string): string | null {
  const candidates = [
    text.match(
      /(?:next\s*(?:automatic\s*)?(?:debit|payment|billing|charge)\s*(?:is|scheduled)?|scheduled|due\s*date|pre-?debit)\s*(?:is|on|for|by|:)?\s*([A-Za-z0-9,\s/-]{5,36})/i
    ),
    text.match(
      /(?:will\s*be\s*(?:auto-)?debited(?:\s+(?:for|to)\s+[^.,;\n]{1,45})?\s+(?:on|by))\s*([A-Za-z0-9,\s/-]{5,36})/i
    ),
    text.match(
      /(?:due|upcoming\s*(?:auto-?pay|debit|payment)[^.,;\n]{0,50}?)\s+(?:on|by)\s+([A-Za-z0-9,\s/-]{5,36})/i
    ),
  ];
  for (const match of candidates) {
    if (match?.[1]) {
      const iso = parseAnyDateToIso(match[1]);
      if (iso) return iso;
    }
  }
  return null;
}

function extractActivationDate(text: string, fallbackIso: string): string | null {
  const m = text.match(
    /(?:registered|activated|created|enabled|set\s*up)\s*(?:successfully\s*)?(?:on|date|:)\s*([A-Za-z0-9,\s/-]{5,24})/i
  );
  if (m?.[1]) {
    const parsed = parseAnyDateToIso(m[1]);
    if (parsed) return parsed;
  }
  return isValidIsoDate(fallbackIso) ? fallbackIso : null;
}

function classifyAutoPayMessage(text: string): {
  isAutoPay: boolean;
  mandateStatus: AutoPayMandateStatus;
  paymentStatus: AutoPayPaymentStatus;
} {
  const lower = text.toLowerCase();
  const isAutoPay =
    /\b(auto-?pay|e-?mandate|upi\s*mandate|standing\s*instruction|nach\s*mandate|recurring\s*(?:payment|debit)|auto-?debit)\b/i.test(
      lower
    ) ||
    (/\bmandate\b/i.test(lower) &&
      /\b(registered|activated|cancelled|canceled|revoked|scheduled|debit|limit|payment|amount)\b/i.test(
        lower
      ));

  if (!isAutoPay) {
    return { isAutoPay: false, mandateStatus: 'active', paymentStatus: 'activated' };
  }

  if (
    /\b(cancelled|canceled|revoked|discontinued|deleted\s*mandate|deactivated|stopped)\b/i.test(
      lower
    )
  ) {
    return { isAutoPay: true, mandateStatus: 'cancelled', paymentStatus: 'cancelled' };
  }

  if (/\b(paused|suspended|on\s*hold)\b/i.test(lower)) {
    return { isAutoPay: true, mandateStatus: 'paused', paymentStatus: 'activated' };
  }

  if (
    /\b(failed|bounced|declined|unsuccessful|rejected|insufficient\s*balance|could\s*not\s*be\s*processed)\b/i.test(
      lower
    )
  ) {
    return { isAutoPay: true, mandateStatus: 'active', paymentStatus: 'failed' };
  }

  const hasRegistrationPhrase =
    /\b(registered|mandate\s*(?:created|activated|set\s*up|approved|enabled)|successfully\s*registered|successfully\s*activated)\b/i.test(
      lower
    );
  const hasFutureDebitPhrase =
    /\b(will\s*be\s*(?:auto-)?debited|pre-?debit|upcoming\s*(?:auto-?pay|debit)|due\s*on|to\s*be\s*debited|scheduled\s*for|next\s*(?:debit|payment))\b/i.test(
      lower
    );
  const hasPastDebitPhrase =
    /\b(completed|succeeded|payment\s*successful|successfully\s*debited|has\s*been\s*debited|auto-?debited\s*on|debited\s*(?:by|for|with)\s*(?:rs|inr|₹)|paid\s*via\s*auto-?pay)\b/i.test(
      lower
    );

  // Requirement 1.3: mandate registration with scheduled future debit is an activation, NOT a completed payment
  if (hasRegistrationPhrase && !hasPastDebitPhrase) {
    return { isAutoPay: true, mandateStatus: 'active', paymentStatus: 'activated' };
  }

  if (hasFutureDebitPhrase && !hasPastDebitPhrase) {
    return { isAutoPay: true, mandateStatus: 'active', paymentStatus: 'upcoming' };
  }

  if (hasPastDebitPhrase) {
    return { isAutoPay: true, mandateStatus: 'active', paymentStatus: 'completed' };
  }

  return { isAutoPay: true, mandateStatus: 'active', paymentStatus: 'activated' };
}

function normalizeServiceKey(serviceName: string): string {
  return serviceName
    .toLowerCase()
    .replace(/\b(subscription|plan|services|service|mandate|autopay|india|pvt|ltd)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim() || serviceName.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function isAutoPayMandateMessage(text: string): boolean {
  return classifyAutoPayMessage(text).isAutoPay;
}

function detectTelecomOperator(text: string, sender: string): string | null {
  const combined = `${sender} ${text}`.toLowerCase();
  if (/\b(jio|reliance\s*jio|myjio|jio\s*prepaid)\b/i.test(combined)) return 'Jio';
  if (/\b(airtel|bharti\s*airtel)\b/i.test(combined)) return 'Airtel';
  if (/\b(vi\s*prepaid|vi\s*recharge|vodafone|idea\s*cellular|\bvi\b)\b/i.test(combined)) {
    return 'Vi';
  }
  if (/\b(bsnl|bharat\s*sanchar)\b/i.test(combined)) return 'BSNL';
  if (/\b(mtnl)\b/i.test(combined)) return 'MTNL';
  if (/\b(mobile\s*recharge|prepaid\s*recharge|recharge\s*successful|talktime\s*recharge)\b/i.test(combined)) {
    return 'Mobile Operator';
  }
  return null;
}

function isMobileRechargeMessage(text: string, sender: string): boolean {
  const lower = text.toLowerCase();
  // Exclude AutoPay mandates (e.g., postpaid/fiber autopay) unless explicitly a prepaid mobile recharge
  if (classifyAutoPayMessage(text).isAutoPay && !/\bprepaid\s*recharge\b/i.test(lower)) {
    return false;
  }
  const hasRechargeSignal =
    /\b(recharge|prepaid|talktime|data\s*pack|validity\s*extended|plan\s*active|unlimited\s*calls)\b/i.test(
      lower
    );
  const operator = detectTelecomOperator(text, sender);
  // Ignore DTH / broadband-only fiber bills unless mobile/prepaid recharge mentioned
  if (/\b(dth|tata\s*play|dish\s*tv|airtel\s*xstream\s*fiber)\b/i.test(lower) && !/\bprepaid\b|\bmobile\b/i.test(lower)) {
    return false;
  }
  return Boolean(hasRechargeSignal && operator);
}

function isRechargeExpiryReminder(text: string): boolean {
  const lower = text.toLowerCase();
  const hasExpiryPhrase =
    /\b(is\s+expiring|expiring\s+(?:on|soon)|plan\s+expires|validity\s+ending|recharge\s+before\s+expiry|due\s+to\s+expire)\b/i.test(
      lower
    );
  const hasSuccessPhrase =
    /\b(is\s+successful|successfully\s+recharged|recharge\s+successful|recharged\s+successfully|recharge\s+confirmed)\b/i.test(
      lower
    );
  return hasExpiryPhrase && !hasSuccessPhrase;
}

function mergeMessageIds(
  ...entries: Array<string | string[] | undefined>
): string[] | undefined {
  const set = new Set<string>();
  for (const entry of entries) {
    if (!entry) continue;
    if (Array.isArray(entry)) {
      for (const id of entry) {
        if (typeof id === 'string' && id.trim()) set.add(id.trim());
      }
    } else if (typeof entry === 'string' && entry.trim()) {
      set.add(entry.trim());
    }
  }
  return set.size > 0 ? Array.from(set) : undefined;
}

function extractValidityDays(text: string): number | null {
  const daysMatch = text.match(
    /(?:validity(?:\s*(?:is|of|:))?\s*|for\s+|valid\s*for\s*)(\d{1,3})\s*days?\b/i
  );
  if (daysMatch?.[1]) {
    const n = Number(daysMatch[1]);
    if (Number.isFinite(n) && n > 0 && n <= 730) return n;
  }

  const standaloneDays = text.match(/\b(\d{1,3})\s*days?\s*(?:validity|pack|plan)\b/i);
  if (standaloneDays?.[1]) {
    const n = Number(standaloneDays[1]);
    if (Number.isFinite(n) && n > 0 && n <= 730) return n;
  }

  const monthMatch = text.match(
    /(?:validity(?:\s*(?:is|of|:))?\s*|for\s+|valid\s*for\s*)(\d{1,2})\s*months?\b/i
  );
  if (monthMatch?.[1]) {
    const m = Number(monthMatch[1]);
    if (Number.isFinite(m) && m > 0 && m <= 24) return m * 30;
  }

  if (/(?:validity(?:\s*(?:is|of|:))?\s*|valid\s*for\s*)1\s*year\b|\b365\s*days?\b/i.test(text)) {
    return 365;
  }

  return null;
}

function extractExplicitExpiryIso(text: string): string | null {
  const m = text.match(
    /(?:expir(?:es?|y|ing)\s*(?:on|date|:)?|valid\s*(?:till|until|upto|up\s*to)\s*:?)\s*([A-Za-z0-9,\s/-]{5,24})/i
  );
  if (m?.[1]) {
    return parseAnyDateToIso(m[1]);
  }
  return null;
}

function extractDataAllowance(text: string): string | null {
  const perDay = text.match(/\b(\d+(?:\.\d+)?\s*(?:GB|MB)\s*\/\s*day)\b/i);
  if (perDay?.[1]) return perDay[1].replace(/\s+/g, '');

  const totalData = text.match(/\b(\d+(?:\.\d+)?\s*(?:GB|MB)\s*(?:data|total))\b/i);
  if (totalData?.[1]) return totalData[1].trim();

  if (/\bunlimited\s*5g\s*data\b/i.test(text)) return 'Unlimited 5G Data';
  if (/\bunlimited\s*data\b/i.test(text)) return 'Unlimited Data';
  return null;
}

function extractCallingBenefits(text: string): string | null {
  const parts: string[] = [];
  if (/\bunlimited\s*(?:voice\s*)?calls?\b|\bunlimited\s*calling\b/i.test(text)) {
    parts.push('Unlimited calls');
  }
  const smsMatch = text.match(/\b(\d+\s*SMS\s*\/\s*day)\b/i);
  if (smsMatch?.[1]) {
    parts.push(smsMatch[1].replace(/\s+/g, ''));
  }
  if (parts.length > 0) return parts.join(' + ');
  return null;
}

export function extractAutoPayAndRechargeRecords(params: {
  messages: VaaniMessage[];
  smsMode: SmsConnectionMode;
  demoPaymentSms?: Array<{
    id: string;
    dateIso: string;
    sender: string;
    channel: 'Demo SMS';
    rawText: string;
  }>;
  smartTransactions?: DetectedNotificationTransaction[];
  ingestedMessages?: IngestedFinanceMessage[];
}): {
  autoPayMandates: AutoPayMandate[];
  mobileRecharges: MobileRechargeRecord[];
} {
  const inputs: FinanceSmsInput[] = [];

  for (const msg of params.messages) {
    const inferredIso =
      parseAnyDateToIso(msg.dateLabel) ??
      parseAnyDateToIso(msg.originalText) ??
      getLocalTodayIso();
    inputs.push({
      id: msg.id,
      rawText: `${msg.title}. ${msg.originalText}`,
      sender: msg.sender,
      dateIso: inferredIso,
      channel: msg.channel,
      sourceMessageId: msg.id,
      isDemo: msg.isDemo,
    });
  }

  if (params.smsMode === 'demo_simulated' && Array.isArray(params.demoPaymentSms)) {
    for (const rec of params.demoPaymentSms) {
      inputs.push({
        id: rec.id,
        rawText: rec.rawText,
        sender: rec.sender,
        dateIso: rec.dateIso,
        channel: rec.channel,
        sourceMessageId: rec.id,
        isDemo: true,
      });
    }
  }

  if (Array.isArray(params.smartTransactions)) {
    for (const tx of params.smartTransactions) {
      inputs.push({
        id: `notif-${tx.id}`,
        rawText: tx.rawNotificationText,
        sender: tx.appName || tx.counterparty,
        dateIso: tx.dateIso,
        channel: 'Notification',
        sourceMessageId: tx.id,
        isDemo: Boolean(tx.isSampleTest),
      });
    }
  }

  if (Array.isArray(params.ingestedMessages)) {
    for (const ing of params.ingestedMessages) {
      inputs.push({
        id: ing.id,
        rawText: ing.rawText,
        sender: ing.sender,
        dateIso: ing.dateIso,
        channel: ing.channel,
        sourceMessageId: ing.sourceMessageId ?? ing.id,
        isDemo: false,
      });
    }
  }

  const seenFingerprints = new Set<string>();
  const mandateByService = new Map<string, AutoPayMandate>();
  const recharges: MobileRechargeRecord[] = [];
  const nowIso = new Date().toISOString();

  // Sort inputs oldest -> newest so lifecycle events (activation -> upcoming -> completed/cancelled) merge chronologically
  const sortedInputs = [...inputs].sort((a, b) => a.dateIso.localeCompare(b.dateIso));

  for (const item of sortedInputs) {
    if (hasOtpOrSensitiveSecret(item.rawText)) continue;

    const sanitizedText = maskMobileNumbersInText(item.rawText);
    const fingerprint = buildSourceFingerprint(item.channel, sanitizedText, item.dateIso);
    if (seenFingerprints.has(fingerprint)) continue;
    seenFingerprints.add(fingerprint);

    const apClass = classifyAutoPayMessage(sanitizedText);
    if (apClass.isAutoPay) {
      const serviceName = extractAutoPayServiceName(sanitizedText, item.sender);
      const serviceKey = normalizeServiceKey(serviceName);
      const { amount, mandateLimit } = extractAutoPayAmounts(sanitizedText);
      const nextPaymentDate = extractAutoPayNextDate(sanitizedText);
      const frequency = extractPaymentFrequency(sanitizedText);
      const method = extractPaymentMethod(sanitizedText);
      const activationDate =
        apClass.paymentStatus === 'activated'
          ? extractActivationDate(sanitizedText, item.dateIso)
          : null;

      const existing = mandateByService.get(serviceKey);
      if (!existing) {
        mandateByService.set(serviceKey, {
          id: stableHashId('ap', serviceKey),
          serviceName,
          amount,
          mandateLimit,
          activationDate: activationDate ?? (isValidIsoDate(item.dateIso) ? item.dateIso : null),
          nextPaymentDate,
          lastPaymentDate:
            apClass.paymentStatus === 'completed' && isValidIsoDate(item.dateIso)
              ? item.dateIso
              : null,
          paymentFrequency: frequency,
          paymentStatus: apClass.paymentStatus,
          mandateStatus: apClass.mandateStatus,
          paymentMethod: method,
          sourceMessageId: item.sourceMessageId,
          relatedMessageIds: mergeMessageIds(item.sourceMessageId),
          sourceFingerprint: fingerprint,
          sourceChannel: item.channel,
          rawText: sanitizedText,
          isDemo: item.isDemo,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      } else {
        // Update existing AutoPay record without creating duplicate entries
        let resolvedNextDate = nextPaymentDate ?? existing.nextPaymentDate;
        if (
          apClass.paymentStatus === 'completed' &&
          !nextPaymentDate &&
          existing.nextPaymentDate &&
          item.dateIso >= existing.nextPaymentDate
        ) {
          resolvedNextDate = null;
        }
        mandateByService.set(serviceKey, {
          ...existing,
          serviceName:
            serviceName.length > existing.serviceName.length &&
            serviceName !== 'AutoPay Service'
              ? serviceName
              : existing.serviceName,
          amount: amount ?? existing.amount,
          mandateLimit: mandateLimit ?? existing.mandateLimit,
          activationDate: existing.activationDate ?? activationDate,
          nextPaymentDate:
            apClass.mandateStatus === 'cancelled' ? resolvedNextDate : resolvedNextDate,
          lastPaymentDate:
            apClass.paymentStatus === 'completed' && isValidIsoDate(item.dateIso)
              ? item.dateIso
              : existing.lastPaymentDate,
          paymentFrequency: frequency ?? existing.paymentFrequency,
          paymentStatus: apClass.paymentStatus,
          mandateStatus: apClass.mandateStatus,
          paymentMethod: method ?? existing.paymentMethod,
          sourceMessageId: item.sourceMessageId ?? existing.sourceMessageId,
          relatedMessageIds: mergeMessageIds(
            existing.relatedMessageIds,
            existing.sourceMessageId,
            item.sourceMessageId
          ),
          sourceChannel: item.channel,
          rawText: sanitizedText,
          isDemo: existing.isDemo && item.isDemo,
          updatedAt: nowIso,
        });
      }
      continue;
    }

    if (isMobileRechargeMessage(sanitizedText, item.sender)) {
      const operator = detectTelecomOperator(sanitizedText, item.sender) ?? 'Mobile Operator';
      const amtMatch = sanitizedText.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
      const amount = amtMatch?.[1] ? parseCurrencyNumber(amtMatch[1]) : null;
      const isExpiryReminder = isRechargeExpiryReminder(sanitizedText);
      const explicitExpiry = extractExplicitExpiryIso(sanitizedText);
      const rechargeDate = isExpiryReminder
        ? (isValidIsoDate(item.dateIso) ? item.dateIso : null)
        : (parseAnyDateToIso(sanitizedText, item.dateIso) ??
          (isValidIsoDate(item.dateIso) ? item.dateIso : null));
      const validityDays = extractValidityDays(sanitizedText);
      const expiryDate =
        explicitExpiry ??
        (!isExpiryReminder && rechargeDate && validityDays !== null
          ? addDaysIso(rechargeDate, validityDays)
          : null);
      const dataAllowance = extractDataAllowance(sanitizedText);
      const callingBenefits = extractCallingBenefits(sanitizedText);
      const mobileNumberMasked = extractMaskedMobileNumber(sanitizedText);

      if (isExpiryReminder) {
        const existingIdx = recharges.findIndex(
          (r) =>
            r.operator.toLowerCase() === operator.toLowerCase() &&
            (!mobileNumberMasked ||
              !r.mobileNumberMasked ||
              r.mobileNumberMasked === mobileNumberMasked) &&
            ((explicitExpiry && r.expiryDate === explicitExpiry) ||
              (amount !== null && r.amount === amount) ||
              !r.expiryDate)
        );
        if (existingIdx >= 0) {
          const prev = recharges[existingIdx];
          recharges[existingIdx] = {
            ...prev,
            amount: prev.amount ?? amount,
            expiryDate: explicitExpiry ?? prev.expiryDate,
            dataAllowance: prev.dataAllowance ?? dataAllowance,
            callingBenefits: prev.callingBenefits ?? callingBenefits,
            mobileNumberMasked: prev.mobileNumberMasked ?? mobileNumberMasked,
            sourceMessageId: prev.sourceMessageId ?? item.sourceMessageId,
            relatedMessageIds: mergeMessageIds(
              prev.relatedMessageIds,
              prev.sourceMessageId,
              item.sourceMessageId
            ),
            isDemo: prev.isDemo && item.isDemo,
            updatedAt: nowIso,
          };
          continue;
        }
      }

      const planParts = [
        validityDays !== null ? `${validityDays} days` : null,
        dataAllowance,
        callingBenefits,
      ].filter((p): p is string => Boolean(p));

      const candidate: MobileRechargeRecord = {
        id: stableHashId('rch', `${operator}|${rechargeDate ?? ''}|${amount ?? ''}|${fingerprint}`),
        operator,
        amount,
        rechargeDate,
        validityDays,
        expiryDate,
        dataAllowance,
        callingBenefits,
        planDetails: planParts.length > 0 ? planParts.join(' · ') : null,
        mobileNumberMasked,
        sourceMessageId: item.sourceMessageId,
        relatedMessageIds: mergeMessageIds(item.sourceMessageId),
        sourceFingerprint: fingerprint,
        sourceChannel: item.channel,
        rawText: sanitizedText,
        isDemo: item.isDemo,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      // Deduplicate/merge bank debit SMS + telecom operator SMS on the same day, operator & amount
      const duplicateIdx = recharges.findIndex(
        (r) =>
          r.operator.toLowerCase() === candidate.operator.toLowerCase() &&
          r.amount !== null &&
          r.amount === candidate.amount &&
          r.rechargeDate !== null &&
          r.rechargeDate === candidate.rechargeDate
      );

      if (duplicateIdx >= 0) {
        const prev = recharges[duplicateIdx];
        const mergedValidity = candidate.validityDays ?? prev.validityDays;
        const mergedData = candidate.dataAllowance ?? prev.dataAllowance;
        const mergedCalling = candidate.callingBenefits ?? prev.callingBenefits;
        const mergedPlanParts = [
          mergedValidity !== null ? `${mergedValidity} days` : null,
          mergedData,
          mergedCalling,
        ].filter((p): p is string => Boolean(p));

        recharges[duplicateIdx] = {
          ...prev,
          validityDays: mergedValidity,
          expiryDate: candidate.expiryDate ?? prev.expiryDate,
          dataAllowance: mergedData,
          callingBenefits: mergedCalling,
          planDetails: mergedPlanParts.length > 0 ? mergedPlanParts.join(' · ') : prev.planDetails,
          mobileNumberMasked: candidate.mobileNumberMasked ?? prev.mobileNumberMasked,
          sourceMessageId:
            prev.validityDays !== null && candidate.validityDays === null
              ? (prev.sourceMessageId ?? candidate.sourceMessageId)
              : (candidate.sourceMessageId ?? prev.sourceMessageId),
          relatedMessageIds: mergeMessageIds(
            prev.relatedMessageIds,
            prev.sourceMessageId,
            candidate.relatedMessageIds,
            candidate.sourceMessageId
          ),
          rawText:
            candidate.validityDays !== null || candidate.rawText.length > prev.rawText.length
              ? candidate.rawText
              : prev.rawText,
          isDemo: prev.isDemo && candidate.isDemo,
          updatedAt: nowIso,
        };
      } else {
        recharges.push(candidate);
      }
    }
  }

  const autoPayMandates = Array.from(mandateByService.values()).sort((a, b) => {
    const aActive = a.mandateStatus === 'active' ? 0 : 1;
    const bActive = b.mandateStatus === 'active' ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    const aDate = a.nextPaymentDate ?? a.lastPaymentDate ?? a.activationDate ?? '';
    const bDate = b.nextPaymentDate ?? b.lastPaymentDate ?? b.activationDate ?? '';
    return aDate.localeCompare(bDate);
  });

  const mobileRecharges = recharges.sort((a, b) =>
    (b.rechargeDate ?? '').localeCompare(a.rechargeDate ?? '')
  );

  return { autoPayMandates, mobileRecharges };
}

export function mergeStoredAndExtractedMandates(
  stored: AutoPayMandate[],
  extracted: AutoPayMandate[]
): AutoPayMandate[] {
  const byId = new Map<string, AutoPayMandate>();
  for (const m of stored) {
    byId.set(m.id, m);
  }
  for (const m of extracted) {
    const prev = byId.get(m.id);
    if (!prev) {
      byId.set(m.id, m);
    } else {
      byId.set(m.id, {
        ...prev,
        ...m,
        amount: m.amount ?? prev.amount,
        mandateLimit: m.mandateLimit ?? prev.mandateLimit,
        activationDate: prev.activationDate ?? m.activationDate,
        paymentFrequency: m.paymentFrequency ?? prev.paymentFrequency,
        paymentMethod: m.paymentMethod ?? prev.paymentMethod,
        relatedMessageIds: mergeMessageIds(
          prev.relatedMessageIds,
          prev.sourceMessageId,
          m.relatedMessageIds,
          m.sourceMessageId
        ),
      });
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    const aActive = a.mandateStatus === 'active' ? 0 : 1;
    const bActive = b.mandateStatus === 'active' ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    return (a.nextPaymentDate ?? '9999-99-99').localeCompare(b.nextPaymentDate ?? '9999-99-99');
  });
}

export function mergeStoredAndExtractedRecharges(
  stored: MobileRechargeRecord[],
  extracted: MobileRechargeRecord[]
): MobileRechargeRecord[] {
  const byFingerprint = new Map<string, MobileRechargeRecord>();
  for (const r of stored) {
    byFingerprint.set(r.sourceFingerprint, r);
  }
  for (const r of extracted) {
    const existing = Array.from(byFingerprint.values()).find(
      (prev) =>
        prev.sourceFingerprint === r.sourceFingerprint ||
        (prev.operator.toLowerCase() === r.operator.toLowerCase() &&
          prev.amount === r.amount &&
          prev.rechargeDate === r.rechargeDate)
    );
    if (!existing) {
      byFingerprint.set(r.sourceFingerprint, r);
    } else {
      byFingerprint.set(existing.sourceFingerprint, {
        ...existing,
        ...r,
        id: existing.id,
        sourceFingerprint: existing.sourceFingerprint,
        validityDays: r.validityDays ?? existing.validityDays,
        expiryDate: r.expiryDate ?? existing.expiryDate,
        dataAllowance: r.dataAllowance ?? existing.dataAllowance,
        callingBenefits: r.callingBenefits ?? existing.callingBenefits,
        planDetails: r.planDetails ?? existing.planDetails,
        mobileNumberMasked: r.mobileNumberMasked ?? existing.mobileNumberMasked,
        relatedMessageIds: mergeMessageIds(
          existing.relatedMessageIds,
          existing.sourceMessageId,
          r.relatedMessageIds,
          r.sourceMessageId
        ),
      });
    }
  }
  return Array.from(byFingerprint.values()).sort((a, b) =>
    (b.rechargeDate ?? '').localeCompare(a.rechargeDate ?? '')
  );
}

export function computeFinanceReminders(params: {
  autoPayMandates: AutoPayMandate[];
  mobileRecharges: MobileRechargeRecord[];
  settings: AutoPayNotificationSettings;
  dismissedKeys: string[];
  todayIso?: string;
  includeDismissed?: boolean;
}): FinanceReminderRecord[] {
  const todayIso = params.todayIso ?? getLocalTodayIso();
  const daysBefore = Math.max(1, Math.min(60, Math.round(params.settings.daysBefore || 2)));
  const dismissedSet = new Set(params.dismissedKeys);
  const reminders: FinanceReminderRecord[] = [];
  const seenReminderKeys = new Set<string>();

  // 1. AutoPay reminders (only active mandates awaiting scheduled debit; never cancelled or completed)
  for (const mandate of params.autoPayMandates) {
    if (mandate.mandateStatus !== 'active') continue;
    if (mandate.paymentStatus === 'cancelled' || mandate.paymentStatus === 'completed') continue;
    if (!isValidIsoDate(mandate.nextPaymentDate)) continue;

    const daysRemaining = diffDaysIso(mandate.nextPaymentDate, todayIso);
    if (daysRemaining < 0 || daysRemaining > daysBefore) continue;

    const reminderDate = addDaysIso(mandate.nextPaymentDate, -daysBefore);
    const dismissKey = `autopay:${mandate.id}::${mandate.nextPaymentDate}`;
    if (seenReminderKeys.has(dismissKey)) continue;
    seenReminderKeys.add(dismissKey);

    const isDismissed = dismissedSet.has(dismissKey);
    if (isDismissed && !params.includeDismissed) continue;
    reminders.push({
      id: `rem-ap-${mandate.id}`,
      reminderType: 'autopay',
      relatedRecordId: mandate.id,
      title: `${mandate.serviceName} AutoPay Reminder`,
      serviceOrOperator: mandate.serviceName,
      amount: mandate.amount,
      mandateLimit: mandate.mandateLimit,
      targetDate: mandate.nextPaymentDate,
      reminderDate,
      daysBefore,
      daysRemaining,
      paymentFrequency: mandate.paymentFrequency,
      notificationStatus: isDismissed ? 'dismissed' : 'active',
      dismissKey,
      dismissedAt: isDismissed ? 'hidden' : null,
      sourceMessageId: mandate.sourceMessageId,
      relatedMessageIds: mergeMessageIds(mandate.relatedMessageIds, mandate.sourceMessageId),
    });
  }

  // 2. Mobile Recharge expiry reminders (latest recharge per operator/masked number with known expiry)
  const latestByLine = new Map<string, MobileRechargeRecord>();
  for (const rec of params.mobileRecharges) {
    const lineKey = `${rec.operator.toLowerCase()}::${rec.mobileNumberMasked ?? 'default'}`;
    const prev = latestByLine.get(lineKey);
    if (!prev || (rec.rechargeDate ?? '') > (prev.rechargeDate ?? '')) {
      latestByLine.set(lineKey, rec);
    }
  }

  const rechargeWindowDays = Math.max(3, Math.min(daysBefore, 14));
  for (const rec of latestByLine.values()) {
    if (!isValidIsoDate(rec.expiryDate)) continue;
    const daysRemaining = diffDaysIso(rec.expiryDate, todayIso);
    if (daysRemaining < 0 || daysRemaining > rechargeWindowDays) continue;

    const reminderDate = addDaysIso(rec.expiryDate, -rechargeWindowDays);
    const dismissKey = `recharge:${rec.id}::${rec.expiryDate}`;
    if (seenReminderKeys.has(dismissKey)) continue;
    seenReminderKeys.add(dismissKey);

    const isDismissed = dismissedSet.has(dismissKey);
    if (isDismissed && !params.includeDismissed) continue;
    reminders.push({
      id: `rem-rch-${rec.id}`,
      reminderType: 'recharge',
      relatedRecordId: rec.id,
      title: `${rec.operator} Recharge Expiring`,
      serviceOrOperator: rec.operator,
      amount: rec.amount,
      targetDate: rec.expiryDate,
      reminderDate,
      daysBefore: rechargeWindowDays,
      daysRemaining,
      validityDays: rec.validityDays,
      mobileNumberMasked: rec.mobileNumberMasked,
      notificationStatus: isDismissed ? 'dismissed' : 'active',
      dismissKey,
      dismissedAt: isDismissed ? 'hidden' : null,
      sourceMessageId: rec.sourceMessageId,
      relatedMessageIds: mergeMessageIds(rec.relatedMessageIds, rec.sourceMessageId),
    });
  }

  return reminders.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function buildAutoPaySpokenSummary(params: {
  mandates: AutoPayMandate[];
  language: LanguageCode;
  todayIso?: string;
}): string {
  const { mandates, language } = params;
  const active = mandates.filter((m) => m.mandateStatus === 'active');
  const nextScheduled = active
    .filter((m) => isValidIsoDate(m.nextPaymentDate) && m.paymentStatus !== 'completed')
    .sort((a, b) => (a.nextPaymentDate ?? '').localeCompare(b.nextPaymentDate ?? ''))[0];

  if (mandates.length === 0) {
    if (language === 'hi') {
      return 'अभी आपके जुड़े संदेशों में कोई सक्रिय AutoPay या मैंडेट नहीं मिला है।';
    }
    if (language === 'en') {
      return 'No AutoPay subscriptions or mandates were found in your connected messages yet.';
    }
    return 'Abhi aapke connected messages mein koi AutoPay subscription ya mandate nahi mila hai.';
  }

  const nextAmount = nextScheduled
    ? formatFinanceInr(nextScheduled.amount ?? nextScheduled.mandateLimit)
    : '';
  const nextDateStr = nextScheduled
    ? formatFinanceDate(nextScheduled.nextPaymentDate)
    : '';

  if (language === 'hi') {
    if (nextScheduled) {
      return `आपके ${active.length} AutoPay सक्रिय हैं। अगला भुगतान ${nextScheduled.serviceName} के लिए ${nextDateStr} को ${nextAmount} है।`;
    }
    return `आपके ${active.length} AutoPay सक्रिय हैं। अभी कोई आगामी कटौती तय नहीं है।`;
  }

  if (language === 'en') {
    if (nextScheduled) {
      return `You have ${active.length} active AutoPay ${active.length === 1 ? 'subscription' : 'subscriptions'}. Your next scheduled payment is ${nextAmount} for ${nextScheduled.serviceName} on ${nextDateStr}.`;
    }
    return `You have ${active.length} active AutoPay ${active.length === 1 ? 'subscription' : 'subscriptions'}, with no upcoming debit date scheduled right now.`;
  }

  if (nextScheduled) {
    return `Aapke ${active.length} AutoPay active hain. Agla automatic payment ${nextScheduled.serviceName} ke liye ${nextDateStr} ko ${nextAmount} ka hai.`;
  }
  return `Aapke ${active.length} AutoPay active hain. Abhi koi agla upcoming payment date scheduled nahi hai.`;
}

export function buildRechargeSpokenSummary(params: {
  recharges: MobileRechargeRecord[];
  language: LanguageCode;
  todayIso?: string;
}): string {
  const { recharges, language } = params;
  const todayIso = params.todayIso ?? getLocalTodayIso();
  const latest = recharges[0];

  if (!latest) {
    if (language === 'hi') {
      return 'अभी आपके संदेशों में कोई मोबाइल रिचार्ज रिकॉर्ड नहीं मिला है।';
    }
    if (language === 'en') {
      return 'No mobile recharge messages were found in your connected SMS or emails yet.';
    }
    return 'Abhi aapke messages mein koi mobile recharge record nahi mila hai.';
  }

  const amtStr = latest.amount !== null ? formatFinanceInr(latest.amount) : '';
  const rchDateStr = formatFinanceDate(latest.rechargeDate);

  if (isValidIsoDate(latest.expiryDate)) {
    const daysLeft = diffDaysIso(latest.expiryDate, todayIso);
    const expStr = formatFinanceDate(latest.expiryDate);
    if (language === 'hi') {
      return `आपका पिछला ${latest.operator} रिचार्ज ${amtStr} का ${rchDateStr} को हुआ था। यह प्लान ${expStr} को समाप्त होगा (${daysLeft >= 0 ? `${daysLeft} दिन शेष` : 'समाप्त हो चुका है'})।`;
    }
    if (language === 'en') {
      return `Your last ${latest.operator} recharge of ${amtStr} was on ${rchDateStr}. ${daysLeft >= 0 ? `Your plan expires on ${expStr} (${daysLeft} days left).` : `Your plan expired on ${expStr}.`}`;
    }
    return `Aapka last ${latest.operator} recharge ${amtStr} ka ${rchDateStr} ko hua tha. Yeh plan ${expStr} ko expire hoga (${daysLeft >= 0 ? `${daysLeft} din baaki hain` : 'expire ho chuka hai'}).`;
  }

  if (language === 'hi') {
    return `आपका पिछला ${latest.operator} रिचार्ज ${amtStr} का ${rchDateStr} को हुआ था। इस संदेश में वैलिडिटी की तारीख उपलब्ध नहीं है।`;
  }
  if (language === 'en') {
    return `Your last ${latest.operator} recharge of ${amtStr} was on ${rchDateStr}. Validity and expiry date were not mentioned in that message.`;
  }
  return `Aapka last ${latest.operator} recharge ${amtStr} ka ${rchDateStr} ko hua tha. Is message mein validity aur expiry date nahi likhi hai.`;
}

export function answerFinanceVoiceQuery(params: {
  question: string;
  language: string;
  autoPayMandates: AutoPayMandate[];
  mobileRecharges: MobileRechargeRecord[];
  todayIso?: string;
}): {
  matched: boolean;
  answer: string;
  referencedMessageIds: string[];
  safetyNote: string;
} {
  const q = params.question.toLowerCase();
  const todayIso = params.todayIso ?? getLocalTodayIso();
  const isHi = params.language === 'hi';
  const isEn = params.language === 'en';

  const mentionsAutoPay =
    /auto-?pay|mandate|autopay|ऑटोपे|ऑटो-पे|मैंडेट|subscription|katega|कटेंगे|कटेगा/i.test(
      q
    );
  const mentionsRecharge =
    /recharge|prepaid|validity|expire|expiry|रिचार्ज|वैलिडिटी|एक्सपायर|समाप्त/i.test(
      q
    );

  if (mentionsAutoPay) {
    const active = params.autoPayMandates.filter((m) => m.mandateStatus === 'active');
    const upcoming = active
      .filter((m) => isValidIsoDate(m.nextPaymentDate) && m.paymentStatus !== 'completed')
      .sort((a, b) => (a.nextPaymentDate ?? '').localeCompare(b.nextPaymentDate ?? ''));

    const refIds = active
      .map((m) => m.sourceMessageId)
      .filter((id): id is string => Boolean(id))
      .slice(0, 4);

    if (params.autoPayMandates.length === 0) {
      return {
        matched: true,
        answer: isEn
          ? 'You currently have 0 AutoPay mandates detected in your connected messages.'
          : isHi
            ? 'अभी आपके जुड़े संदेशों में कोई सक्रिय AutoPay नहीं मिला है।'
            : 'Abhi aapke connected messages mein koi active AutoPay nahi mila hai.',
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    // Q1: How many AutoPays are active?
    if (/kitne|how many|count|active|कितने|सक्रिय/i.test(q) && !/kab|when|date|कब/i.test(q)) {
      const names = active.map((m) => m.serviceName).join(', ');
      return {
        matched: true,
        answer: isEn
          ? `You have ${active.length} active AutoPay ${active.length === 1 ? 'subscription' : 'subscriptions'}${names ? `: ${names}` : ''}.`
          : isHi
            ? `आपके ${active.length} AutoPay सक्रिय हैं${names ? `: ${names}` : ''}।`
            : `Aapke ${active.length} AutoPay active hain${names ? `: ${names}` : ''}.`,
        referencedMessageIds: refIds,
        safetyNote: 'VaaniSetu only tracks your alerts and never alters your bank mandates.',
      };
    }

    // Q2: When is my next AutoPay payment?
    if (/agla|next|kab|when|date|अगला|कब/i.test(q)) {
      const next = upcoming[0];
      if (!next) {
        return {
          matched: true,
          answer: isEn
            ? `You have ${active.length} active AutoPay mandates, and no upcoming payment date is currently scheduled.`
            : isHi
              ? `आपके ${active.length} सक्रिय AutoPay हैं, लेकिन अभी कोई अगली भुगतान तारीख तय नहीं है।`
              : `Aapke ${active.length} AutoPay active hain, aur abhi koi agli payment date scheduled nahi hai.`,
          referencedMessageIds: refIds,
          safetyNote: '',
        };
      }
      const amtText =
        next.amount !== null
          ? formatFinanceInr(next.amount)
          : next.mandateLimit !== null
            ? `${isEn ? 'up to ' : isHi ? 'अधिकतम ' : 'zyada se zyada '}${formatFinanceInr(next.mandateLimit)}`
            : isEn
              ? 'amount not listed'
              : 'amount message mein nahi hai';
      const dateStr = formatFinanceDate(next.nextPaymentDate);
      const daysLeft = diffDaysIso(next.nextPaymentDate!, todayIso);

      return {
        matched: true,
        answer: isEn
          ? `Your next AutoPay payment is for ${next.serviceName} on ${dateStr} (${daysLeft === 0 ? 'today' : `${daysLeft} days remaining`}) for ${amtText}.`
          : isHi
            ? `आपका अगला AutoPay भुगतान ${next.serviceName} के लिए ${dateStr} को है (${daysLeft === 0 ? 'आज' : `${daysLeft} दिन बाद`}), राशि ${amtText} है।`
            : `Aapka agla AutoPay payment ${next.serviceName} ke liye ${dateStr} ko hai (${daysLeft === 0 ? 'aaj' : `${daysLeft} din baad`}), jisme ${amtText} katega.`,
        referencedMessageIds: next.sourceMessageId ? [next.sourceMessageId] : refIds,
        safetyNote: '',
      };
    }

    // Q3: How much money will be deducted in AutoPay?
    if (/kitna|how much|paisa|amount|katega|deduct|कितना|पैसा|कटेगा/i.test(q)) {
      const targetList = upcoming.length > 0 ? upcoming : active;
      const totalScheduled = targetList.reduce(
        (sum, m) => sum + (m.amount ?? m.mandateLimit ?? 0),
        0
      );
      const breakdown = targetList
        .map((m) => {
          const val =
            m.amount !== null
              ? formatFinanceInr(m.amount)
              : m.mandateLimit !== null
                ? `up to ${formatFinanceInr(m.mandateLimit)}`
                : 'Not available';
          return `${m.serviceName} (${val})`;
        })
        .join(', ');

      return {
        matched: true,
        answer: isEn
          ? `Across your ${targetList.length} upcoming/active AutoPay ${targetList.length === 1 ? 'mandate' : 'mandates'}, up to ${formatFinanceInr(totalScheduled)} is scheduled: ${breakdown}.`
          : isHi
            ? `आपके ${targetList.length} सक्रिय/आगामी AutoPay में कुल ${formatFinanceInr(totalScheduled)} तक कट सकते हैं: ${breakdown}।`
            : `Aapke ${targetList.length} active/upcoming AutoPay mein kul ${formatFinanceInr(totalScheduled)} tak kat sakte hain: ${breakdown}.`,
        referencedMessageIds: refIds,
        safetyNote: '',
      };
    }

    return {
      matched: true,
      answer: buildAutoPaySpokenSummary({
        mandates: params.autoPayMandates,
        language: (params.language as LanguageCode) || 'hinglish',
        todayIso,
      }),
      referencedMessageIds: refIds,
      safetyNote: '',
    };
  }

  if (mentionsRecharge) {
    const latest = params.mobileRecharges[0];
    if (!latest) {
      return {
        matched: true,
        answer: isEn
          ? 'No mobile recharge records were found in your connected messages yet.'
          : isHi
            ? 'अभी आपके जुड़े संदेशों में कोई मोबाइल रिचार्ज रिकॉर्ड नहीं मिला है।'
            : 'Abhi aapke connected messages mein koi mobile recharge record nahi mila hai.',
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const refIds = latest.sourceMessageId ? [latest.sourceMessageId] : [];
    const amtStr = latest.amount !== null ? formatFinanceInr(latest.amount) : '';
    const rchDate = formatFinanceDate(latest.rechargeDate);

    // Q5: When did I do my last recharge?
    if (/last|pichla|pichhla|kab kiya|when did|कब किया|पिछला/i.test(q) && !/expire|एक्सपायर|समाप्त/i.test(q)) {
      return {
        matched: true,
        answer: isEn
          ? `Your last mobile recharge was ${amtStr ? `of ${amtStr} ` : ''}on ${latest.operator} on ${rchDate}${latest.validityDays ? ` with ${latest.validityDays} days validity` : ''}.`
          : isHi
            ? `आपका पिछला मोबाइल रिचार्ज ${latest.operator} पर ${rchDate} को${amtStr ? ` ${amtStr} का` : ''} हुआ था${latest.validityDays ? ` (${latest.validityDays} दिन की वैलिडिटी के साथ)` : ''}।`
            : `Aapne last mobile recharge ${latest.operator} par ${rchDate} ko${amtStr ? ` ${amtStr} ka` : ''} kiya tha${latest.validityDays ? ` (${latest.validityDays} din ki validity ke saath)` : ''}.`,
        referencedMessageIds: refIds,
        safetyNote: '',
      };
    }

    // Q4: When will my mobile recharge expire?
    if (isValidIsoDate(latest.expiryDate)) {
      const expDate = formatFinanceDate(latest.expiryDate);
      const daysLeft = diffDaysIso(latest.expiryDate, todayIso);
      return {
        matched: true,
        answer: isEn
          ? daysLeft >= 0
            ? `Your ${latest.operator} recharge${amtStr ? ` (${amtStr})` : ''} will expire on ${expDate} (${daysLeft === 0 ? 'today' : `${daysLeft} days remaining`}).`
            : `Your ${latest.operator} recharge${amtStr ? ` (${amtStr})` : ''} expired on ${expDate}.`
          : isHi
            ? daysLeft >= 0
              ? `आपका ${latest.operator} मोबाइल रिचार्ज${amtStr ? ` (${amtStr})` : ''} ${expDate} को समाप्त होगा (${daysLeft === 0 ? 'आज' : `${daysLeft} दिन शेष हैं`})।`
              : `आपका ${latest.operator} मोबाइल रिचार्ज ${expDate} को समाप्त हो चुका है।`
            : daysLeft >= 0
              ? `Aapka ${latest.operator} mobile recharge${amtStr ? ` (${amtStr})` : ''} ${expDate} ko expire hoga (${daysLeft === 0 ? 'aaj' : `${daysLeft} din baaki hain`}).`
              : `Aapka ${latest.operator} mobile recharge ${expDate} ko expire ho chuka hai.`,
        referencedMessageIds: refIds,
        safetyNote: '',
      };
    }

    return {
      matched: true,
      answer: isEn
        ? `Your last ${latest.operator} recharge${amtStr ? ` of ${amtStr}` : ''} was on ${rchDate}, but the expiry date was not mentioned in that message.`
        : isHi
          ? `आपका पिछला ${latest.operator} रिचार्ज ${rchDate} को हुआ था, लेकिन उस संदेश में एक्सपायरी तारीख नहीं दी गई है।`
          : `Aapka last ${latest.operator} recharge ${rchDate} ko hua tha, lekin us message mein expiry date nahi batayi gayi hai.`,
      referencedMessageIds: refIds,
      safetyNote: '',
    };
  }

  return { matched: false, answer: '', referencedMessageIds: [], safetyNote: '' };
}
