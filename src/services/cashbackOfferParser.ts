import type {
  DetectedNotificationTransaction,
  FinanceSourceChannel,
  IngestedFinanceMessage,
  LanguageCode,
  PaymentOfferPlatform,
  PaymentOfferRecord,
  PaymentOfferStatus,
  PaymentOfferType,
  SmsConnectionMode,
  VaaniMessage,
} from '../types/vaani';
import type { DemoPaymentSmsRecord } from '../data/demoData';
import {
  addDaysIso,
  diffDaysIso,
  formatFinanceDate,
  formatFinanceInr,
  getLocalTodayIso,
  isValidIsoDate,
  maskMobileNumbersInText,
  parseAnyDateToIso,
} from './autopayRechargeParser.ts';

interface OfferMessageInput {
  id: string;
  rawText: string;
  sender: string;
  dateIso: string;
  channel: FinanceSourceChannel;
  sourceMessageId?: string;
  isDemo: boolean;
}

function stableOfferHash(prefix: string, input: string): string {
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
  return `${prefix}_${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}

function hasSensitiveOtpOrAuth(text: string): boolean {
  return /\b(otp|one[\s-]?time[\s-]?password|upi\s*pin|mpin|atm\s*pin|cvv|verification\s*code)\b/i.test(
    text
  );
}

export function detectPaymentOfferPlatform(
  text: string,
  sender: string
): PaymentOfferPlatform | null {
  const combined = `${sender} ${text}`.toLowerCase();
  if (/\bpaytm\b|paytmo|paytm\s*(?:upi|wallet|offers?)/i.test(combined)) return 'Paytm';
  if (/\bphone\s*pe\b|phonpe/i.test(combined)) return 'PhonePe';
  if (/\bgoogle\s*pay\b|\bgpay\b|\bg-pay\b|gpayin/i.test(combined)) return 'Google Pay';
  if (/\bamazon\s*pay\b|amzpay/i.test(combined)) return 'Amazon Pay';
  if (/\bbhim\s*(?:upi|app)?\b/i.test(combined)) return 'BHIM';
  if (/\bcred\s*(?:pay|upi|app|rewards?|cashback)?\b/i.test(combined)) return 'CRED';
  if (/\bmobikwik\b|mbkwik/i.test(combined)) return 'MobiKwik';
  if (/\b(freecharge|payzapp|slice\s*upi|navi\s*upi|jupiter\s*upi)\b/i.test(combined)) {
    return 'Other Payment App';
  }
  return null;
}

function isAlreadyReceivedCashbackOrBankAlert(text: string): boolean {
  const lower = text.toLowerCase();
  // Actual bank debit/credit alerts without a promotional next-transaction offer
  if (
    /\b(a\/c|acct|account)\s*[x*\d]+.*\b(debited|credited)\b/i.test(lower) &&
    !/\b(next\s*eligible|cashback\s*offer|instant\s*discount|scratch\s*card|valid\s*(?:till|until|upto))\b/i.test(
      lower
    )
  ) {
    return true;
  }

  // Cashback ALREADY credited/received into wallet or bank (not a promotional offer to redeem)
  if (
    /\b(?:cashback|reward|refund)\s*(?:of\s*(?:rs\.?|inr|₹)\s*[\d,.]+)?\s*(?:has\s*been|is|was)?\s*(?:credited|received|added|deposited)\b/i.test(
      lower
    ) ||
    /\byou\s*(?:have\s*)?received\s*(?:rs\.?|inr|₹)?\s*[\d,.]*\s*(?:cashback|reward)\b/i.test(
      lower
    ) ||
    /\bcredited\s*(?:with|to\s*your\s*(?:wallet|account|bank))[^.\n]{0,40}\bcashback\b/i.test(lower)
  ) {
    return true;
  }

  // AutoPay mandates
  if (
    /\b(auto-?pay|e-?mandate|upi\s*mandate|standing\s*instruction)\b/i.test(lower) &&
    !/\b(cashback|instant\s*discount|scratch\s*card)\b/i.test(lower)
  ) {
    return true;
  }

  return false;
}

export function isPromotionalPaymentOfferMessage(text: string, sender: string): boolean {
  if (!text || text.trim().length < 12) return false;
  if (hasSensitiveOtpOrAuth(text)) return false;

  const platform = detectPaymentOfferPlatform(text, sender);
  if (!platform) return false;

  if (isAlreadyReceivedCashbackOrBankAlert(text)) return false;

  const lower = text.toLowerCase();
  const hasPromoSignal =
    /\b(cashback|cash\s*back|instant\s*discount|discount|scratch\s*card|assured\s*reward|reward\s*points|win\s*(?:up\s*to)?|get\s*(?:up\s*to\s*)?(?:rs\.?|inr|₹)|earn\s*(?:up\s*to\s*)?(?:rs\.?|inr|₹)|flat\s*(?:rs\.?|inr|₹|\d+%)\s*(?:off|cashback|discount)|save\s*(?:rs\.?|inr|₹)|eligible\s*(?:transaction|purchase|order)|voucher)\b/i.test(
      lower
    );

  return hasPromoSignal;
}

function classifyOfferType(text: string): {
  offerType: PaymentOfferType;
  offerTypeLabel: string;
} {
  const lower = text.toLowerCase();
  if (/\b(instant\s*discount|discount\s*(?:of|up\s*to)|flat\s*(?:rs\.?|inr|₹|\d+%)\s*off|\d+%\s*off)\b/i.test(lower)) {
    return {
      offerType: 'discount',
      offerTypeLabel: /\binstant\s*discount\b/i.test(lower) ? 'Instant Discount' : 'Discount',
    };
  }
  if (
    /\b(scratch\s*card|reward\s*points?|assured\s*reward|coins|jackpot|voucher)\b/i.test(lower) &&
    !/\bcashback\b/i.test(lower)
  ) {
    return {
      offerType: 'reward',
      offerTypeLabel: 'Reward',
    };
  }
  if (/\bcash\s*back\b|\bcashback\b/i.test(lower)) {
    const isShopping = /\b(shop|shopping|myntra|flipkart|amazon(?!\s*pay)|ajio|nykaa|bigbasket|blinkit|zepto|swiggy|zomato|order)\b/i.test(
      lower
    );
    return {
      offerType: 'cashback',
      offerTypeLabel: isShopping ? 'Shopping Cashback' : 'Cashback',
    };
  }
  return {
    offerType: 'reward',
    offerTypeLabel: 'Reward',
  };
}

const KNOWN_MERCHANTS: Array<{ rx: RegExp; name: string }> = [
  { rx: /\bmyntra\b/i, name: 'Myntra' },
  { rx: /\bswiggy\b/i, name: 'Swiggy' },
  { rx: /\bzomato\b/i, name: 'Zomato' },
  { rx: /\bflipkart\b/i, name: 'Flipkart' },
  { rx: /\bbigbasket\b/i, name: 'BigBasket' },
  { rx: /\bblinkit\b/i, name: 'Blinkit' },
  { rx: /\bzepto\b/i, name: 'Zepto' },
  { rx: /\bajio\b/i, name: 'AJIO' },
  { rx: /\bnykaa\b/i, name: 'Nykaa' },
  { rx: /\bmeesho\b/i, name: 'Meesho' },
  { rx: /\bbookmyshow\b/i, name: 'BookMyShow' },
  { rx: /\bmakemytrip\b/i, name: 'MakeMyTrip' },
  { rx: /\birctc\b/i, name: 'IRCTC' },
  { rx: /\buber\b/i, name: 'Uber' },
  { rx: /\bola\b/i, name: 'Ola' },
  { rx: /\bjiomart\b/i, name: 'JioMart' },
  { rx: /\bdomino'?s\b/i, name: "Domino's" },
  { rx: /\bdmart\b/i, name: 'DMart' },
  { rx: /\bjio\b/i, name: 'Jio' },
  { rx: /\bairtel\b/i, name: 'Airtel' },
  { rx: /\bvi\s*(?:prepaid|recharge|number)\b/i, name: 'Vi' },
  { rx: /\bbsnl\b/i, name: 'BSNL' },
  { rx: /\bamazon(?!\s*pay)(?:\.in)?\b/i, name: 'Amazon' },
];

function extractMerchantName(text: string, platform: PaymentOfferPlatform): string | null {
  for (const m of KNOWN_MERCHANTS) {
    if (m.rx.test(text) && m.name.toLowerCase() !== platform.toLowerCase()) {
      return m.name;
    }
  }
  const shopMatch = text.match(
    /\b(?:shop\s+on|order\s+on|orders?\s+on|pay\s+at|valid\s+at)\s+([A-Z][A-Za-z0-9&'.-]{2,28})(?=\s+(?:using|via|with|through|and|for|on)\b|[.,;]|$)/
  );
  if (shopMatch?.[1]) {
    const candidate = shopMatch[1].trim();
    if (
      candidate.toLowerCase() !== platform.toLowerCase() &&
      !/^(partner|verified|eligible|selected|your|next|any|all)$/i.test(candidate)
    ) {
      return candidate;
    }
  }
  return null;
}

function extractApplicableActivity(text: string, merchant: string | null): string {
  const lower = text.toLowerCase();
  if (/\b(mobile\s*recharge|recharge\s*(?:your\s*)?mobile|prepaid\s*recharge|dth\s*recharge)\b/i.test(lower)) {
    return 'Mobile Recharge';
  }
  if (/\b(electricity\s*bill|water\s*bill|gas\s*bill|utility\s*bill|bill\s*payment|broadband\s*bill)\b/i.test(lower)) {
    return 'Bill Payment';
  }
  if (/\b(swiggy|zomato|food|dining|restaurant|order\s*food)\b/i.test(lower)) {
    return 'Food & Dining';
  }
  if (/\b(flight|train|irctc|bus|cab|uber|ola|hotel|travel|ticket)\b/i.test(lower)) {
    return 'Travel & Booking';
  }
  if (
    merchant ||
    /\b(shop|shopping|order|myntra|flipkart|amazon(?!\s*pay)|ajio|nykaa|bigbasket)\b/i.test(lower)
  ) {
    return 'Shopping';
  }
  if (/\b(scan\s*(?:&|and)\s*pay|upi\s*(?:transfer|payment|send\s*money)|send\s*money)\b/i.test(lower)) {
    return 'UPI Payment';
  }
  return 'Eligible Purchase';
}

function parseCurrencyVal(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw.replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function extractOfferAmounts(
  text: string,
  offerType: PaymentOfferType
): {
  cashbackAmount: number | null;
  discountAmount: number | null;
  rewardLabel: string | null;
  minimumTransactionAmount: number | null;
  maximumCashbackLimit: number | null;
} {
  let minimumTransactionAmount: number | null = null;
  let maximumCashbackLimit: number | null = null;

  const minMatch =
    text.match(
      /(?:min(?:imum)?\s*(?:transaction|txn|order|spend|bill(?:\s*payment)?|purchase|amount)|orders?\s*(?:of|above)|purchases?\s*(?:of|above)|spend\s*(?:of|at\s*least)?)\s*(?:is|of|:)?\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i
    ) ||
    text.match(
      /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:or\s*more|and\s*above|\+)\b/i
    );
  if (minMatch?.[1]) {
    minimumTransactionAmount = parseCurrencyVal(minMatch[1]);
  }

  const maxMatch = text.match(
    /(?:max(?:imum)?\s*(?:cashback|discount|reward|limit)|cashback\s*up\s*to)\s*(?:is|of|:)?\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (maxMatch?.[1]) {
    maximumCashbackLimit = parseCurrencyVal(maxMatch[1]);
  }

  const primaryOfferMatch =
    text.match(
      /(?:get|earn|win|flat|save|assured\s*(?:scratch\s*card\s*)?(?:reward|cashback)?\s*(?:of|up\s*to)?|up\s*to)\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:instant\s*)?(?:cashback|discount|off|reward|back)?/i
    ) ||
    text.match(
      /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:instant\s*)?(?:cashback|discount|off|back)\b/i
    );

  let primaryAmt = parseCurrencyVal(primaryOfferMatch?.[1]);

  if (primaryAmt === null) {
    const allMoney = Array.from(
      text.matchAll(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/gi)
    )
      .map((m) => parseCurrencyVal(m[1]))
      .filter((v): v is number => v !== null);
    const nonMin = allMoney.find((v) => v !== minimumTransactionAmount);
    primaryAmt = nonMin ?? null;
  }

  const pctDiscount = text.match(/\b(\d{1,2}%\s*(?:instant\s*)?(?:discount|off|cashback))\b/i);
  const pointsMatch = text.match(/\b([\d,]+\s*(?:reward\s*)?(?:points|coins))\b/i);

  let cashbackAmount: number | null = null;
  let discountAmount: number | null = null;
  let rewardLabel: string | null = null;

  if (offerType === 'cashback') {
    cashbackAmount = primaryAmt ?? maximumCashbackLimit;
  } else if (offerType === 'discount') {
    discountAmount = primaryAmt;
    if (discountAmount === null && pctDiscount?.[1]) {
      rewardLabel = pctDiscount[1].trim();
    }
  } else {
    if (/\bscratch\s*card\b/i.test(text)) {
      rewardLabel = primaryAmt
        ? `Scratch Card up to ${formatFinanceInr(primaryAmt)}`
        : 'Scratch Card Reward';
      cashbackAmount = primaryAmt;
    } else if (pointsMatch?.[1]) {
      rewardLabel = pointsMatch[1].trim();
    } else if (primaryAmt !== null) {
      rewardLabel = `Reward up to ${formatFinanceInr(primaryAmt)}`;
      cashbackAmount = primaryAmt;
    } else {
      rewardLabel = 'Special Reward';
    }
  }

  return {
    cashbackAmount,
    discountAmount,
    rewardLabel,
    minimumTransactionAmount,
    maximumCashbackLimit,
  };
}

function extractOfferExpiryIso(text: string): string | null {
  const m = text.match(
    /(?:valid\s*(?:till|until|upto|up\s*to)|expir(?:es?|y|ing)\s*(?:on|date|:)?|offer\s*ends?\s*(?:on)?|last\s*date)\s*(?:is|on|:)?\s*([A-Za-z0-9,\s/-]{5,32})/i
  );
  if (m?.[1]) {
    return parseAnyDateToIso(m[1]);
  }
  return null;
}

function extractTermsAndConditions(text: string): string | null {
  const tcMatch = text.match(
    /(?:T\s*&\s*C(?:\s*apply)?|Terms\s*(?:&|and)\s*Conditions)\s*:?\s*([^.\n]{4,240}(?:\.[^.\n]{4,120})?)/i
  );
  if (tcMatch?.[1]) {
    return tcMatch[1].trim();
  }

  const condParts: string[] = [];
  const minClause = text.match(
    /((?:min(?:imum)?\s*(?:transaction|txn|order|spend|bill(?:\s*payment)?|purchase)|orders?\s*above)\s*[^.,;]{3,60})/i
  );
  if (minClause?.[1]) condParts.push(minClause[1].trim());

  const eligibilityClause = text.match(
    /((?:valid\s+(?:once\s+per\s+user|on\s+first|only\s+on|for\s+verified)|applicable\s+on)\s+[^.,;]{3,90})/i
  );
  if (eligibilityClause?.[1]) condParts.push(eligibilityClause[1].trim());

  return condParts.length > 0 ? condParts.join(' · ') : null;
}

export function extractSafeOfferLink(text: string): string | null {
  const urlMatch = text.match(/\bhttps?:\/\/[^\s<>"')\]}]+/i);
  if (!urlMatch?.[0]) return null;
  const cleaned = urlMatch[0].replace(/[.,;!?]+$/, '');
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function computeOfferStatus(
  expiryDate: string | null | undefined,
  todayIso: string = getLocalTodayIso()
): PaymentOfferStatus {
  if (!isValidIsoDate(expiryDate)) return 'unknown_expiry';
  if (expiryDate < todayIso) return 'expired';
  const daysLeft = diffDaysIso(expiryDate, todayIso);
  if (daysLeft <= 3) return 'expiring_soon';
  return 'active';
}

function buildCleanOfferDescription(rawText: string): string {
  const withoutUrl = rawText.replace(/\bhttps?:\/\/[^\s]+/gi, '').replace(/\s+/g, ' ').trim();
  const withoutTc = withoutUrl
    .replace(/\s*(?:T\s*&\s*C(?:\s*apply)?|Terms\s*(?:&|and)\s*Conditions)\s*:?.*$/i, '')
    .trim();
  const best = withoutTc || withoutUrl;
  return best.length > 220 ? `${best.slice(0, 217)}...` : best;
}

export function extractPaymentOffers(params: {
  messages: VaaniMessage[];
  smsMode: SmsConnectionMode;
  demoOfferMessages?: DemoPaymentSmsRecord[];
  smartTransactions?: DetectedNotificationTransaction[];
  ingestedMessages?: IngestedFinanceMessage[];
  todayIso?: string;
}): PaymentOfferRecord[] {
  const todayIso = params.todayIso ?? getLocalTodayIso();
  const inputs: OfferMessageInput[] = [];

  for (const msg of params.messages) {
    const inferredIso =
      parseAnyDateToIso(msg.dateLabel) ??
      parseAnyDateToIso(msg.originalText) ??
      todayIso;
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

  if (params.smsMode === 'demo_simulated' && Array.isArray(params.demoOfferMessages)) {
    for (const rec of params.demoOfferMessages) {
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

  const byFingerprint = new Map<string, PaymentOfferRecord>();
  const nowIso = new Date().toISOString();

  for (const item of inputs) {
    const sanitizedText = maskMobileNumbersInText(item.rawText).trim();
    if (!isPromotionalPaymentOfferMessage(sanitizedText, item.sender)) continue;

    const platform = detectPaymentOfferPlatform(sanitizedText, item.sender);
    if (!platform) continue;

    const fingerprint = stableOfferHash(
      'ofp',
      `${platform}|${sanitizedText.toLowerCase().replace(/\s+/g, ' ')}`
    );
    if (byFingerprint.has(fingerprint)) continue;

    const { offerType, offerTypeLabel } = classifyOfferType(sanitizedText);
    const merchantName = extractMerchantName(sanitizedText, platform);
    const applicableActivity = extractApplicableActivity(sanitizedText, merchantName);
    const amounts = extractOfferAmounts(sanitizedText, offerType);
    const expiryDate = extractOfferExpiryIso(sanitizedText);
    const offerStatus = computeOfferStatus(expiryDate, todayIso);
    const termsAndConditions = extractTermsAndConditions(sanitizedText);
    const offerLink = extractSafeOfferLink(sanitizedText);
    const offerDescription = buildCleanOfferDescription(sanitizedText);

    byFingerprint.set(fingerprint, {
      id: stableOfferHash('offer', fingerprint),
      paymentPlatform: platform,
      merchantName,
      offerType,
      offerTypeLabel,
      applicableActivity,
      cashbackAmount: amounts.cashbackAmount,
      discountAmount: amounts.discountAmount,
      rewardLabel: amounts.rewardLabel,
      minimumTransactionAmount: amounts.minimumTransactionAmount,
      maximumCashbackLimit: amounts.maximumCashbackLimit,
      offerDescription,
      expiryDate,
      termsAndConditions,
      offerLink,
      offerStatus,
      sourceMessageId: item.sourceMessageId,
      sourcePlatform: item.channel,
      sourceFingerprint: fingerprint,
      rawText: sanitizedText,
      isDemo: item.isDemo,
      createdAt: isValidIsoDate(item.dateIso) ? `${item.dateIso}T09:00:00.000Z` : nowIso,
      updatedAt: nowIso,
    });
  }

  return sortPaymentOffers(Array.from(byFingerprint.values()), todayIso);
}

function sortPaymentOffers(
  offers: PaymentOfferRecord[],
  todayIso: string = getLocalTodayIso()
): PaymentOfferRecord[] {
  const rank = (s: PaymentOfferStatus) => {
    if (s === 'expiring_soon') return 0;
    if (s === 'active') return 1;
    if (s === 'unknown_expiry') return 2;
    return 3;
  };
  return offers
    .map((o) => ({
      ...o,
      offerStatus: computeOfferStatus(o.expiryDate, todayIso),
    }))
    .sort((a, b) => {
      const rDiff = rank(a.offerStatus) - rank(b.offerStatus);
      if (rDiff !== 0) return rDiff;
      if (a.expiryDate && b.expiryDate) {
        return a.expiryDate.localeCompare(b.expiryDate);
      }
      if (a.expiryDate) return -1;
      if (b.expiryDate) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export function mergeStoredAndExtractedPaymentOffers(
  stored: PaymentOfferRecord[],
  extracted: PaymentOfferRecord[],
  todayIso: string = getLocalTodayIso()
): PaymentOfferRecord[] {
  const byFingerprint = new Map<string, PaymentOfferRecord>();
  for (const s of stored) {
    byFingerprint.set(s.sourceFingerprint || s.id, s);
  }
  for (const e of extracted) {
    const key = e.sourceFingerprint || e.id;
    const prev = byFingerprint.get(key);
    if (!prev) {
      byFingerprint.set(key, e);
    } else {
      byFingerprint.set(key, {
        ...prev,
        ...e,
        expiryDate: e.expiryDate ?? prev.expiryDate,
        termsAndConditions: e.termsAndConditions ?? prev.termsAndConditions,
        offerLink: e.offerLink ?? prev.offerLink,
        minimumTransactionAmount: e.minimumTransactionAmount ?? prev.minimumTransactionAmount,
        maximumCashbackLimit: e.maximumCashbackLimit ?? prev.maximumCashbackLimit,
        createdAt: prev.createdAt || e.createdAt,
      });
    }
  }
  return sortPaymentOffers(Array.from(byFingerprint.values()), todayIso);
}

export function formatOfferHeadlineValue(offer: PaymentOfferRecord): string {
  if (offer.offerType === 'cashback' && offer.cashbackAmount !== null) {
    return `${formatFinanceInr(offer.cashbackAmount)} Cashback`;
  }
  if (offer.offerType === 'discount' && offer.discountAmount !== null) {
    return `${formatFinanceInr(offer.discountAmount)} Instant Discount`;
  }
  if (offer.rewardLabel) {
    return offer.rewardLabel;
  }
  if (offer.cashbackAmount !== null) {
    return `${formatFinanceInr(offer.cashbackAmount)} Cashback`;
  }
  if (offer.discountAmount !== null) {
    return `${formatFinanceInr(offer.discountAmount)} Discount`;
  }
  return offer.offerTypeLabel;
}

export function buildSingleOfferSpokenText(params: {
  offer: PaymentOfferRecord;
  language: LanguageCode;
  todayIso?: string;
}): string {
  const { offer, language } = params;
  const todayIso = params.todayIso ?? getLocalTodayIso();
  const valueStr = formatOfferHeadlineValue(offer);
  const merchantText = offer.merchantName ? ` on ${offer.merchantName}` : '';
  const status = computeOfferStatus(offer.expiryDate, todayIso);

  if (language === 'hi') {
    const expStr = offer.expiryDate
      ? `यह ऑफर ${formatFinanceDate(offer.expiryDate)} तक वैध है।`
      : 'इस संदेश में समाप्ति तिथि नहीं दी गई है।';
    const minStr =
      offer.minimumTransactionAmount !== null
        ? ` न्यूनतम लेनदेन ${formatFinanceInr(offer.minimumTransactionAmount)} है।`
        : '';
    return `${offer.paymentPlatform} पर ${offer.merchantName ? `${offer.merchantName} के लिए ` : ''}${valueStr} ऑफर है। ${offer.offerDescription}${minStr} ${expStr}`;
  }

  if (language === 'en') {
    const expStr = offer.expiryDate
      ? status === 'expired'
        ? `This offer expired on ${formatFinanceDate(offer.expiryDate)}.`
        : `Valid until ${formatFinanceDate(offer.expiryDate)}.`
      : 'Expiry date is not mentioned.';
    const minStr =
      offer.minimumTransactionAmount !== null
        ? ` Minimum transaction is ${formatFinanceInr(offer.minimumTransactionAmount)}.`
        : '';
    return `${offer.paymentPlatform} offer${merchantText}: ${valueStr}. ${offer.offerDescription}${minStr} ${expStr}`;
  }

  const expStr = offer.expiryDate
    ? status === 'expired'
      ? `Yeh offer ${formatFinanceDate(offer.expiryDate)} ko expire ho chuka hai.`
      : `Yeh offer ${formatFinanceDate(offer.expiryDate)} tak valid hai.`
    : 'Is offer ki expiry date message mein nahi batayi gayi hai.';
  const minStr =
    offer.minimumTransactionAmount !== null
      ? ` Minimum transaction ${formatFinanceInr(offer.minimumTransactionAmount)} hai.`
      : '';
  return `${offer.paymentPlatform} par ${offer.merchantName ? `${offer.merchantName} ke liye ` : ''}${valueStr} offer hai. ${offer.offerDescription}${minStr} ${expStr}`;
}

export function buildCashbackOffersSpokenSummary(params: {
  offers: PaymentOfferRecord[];
  language: LanguageCode;
  todayIso?: string;
}): string {
  const { offers, language } = params;
  const todayIso = params.todayIso ?? getLocalTodayIso();
  const live = offers.filter((o) => computeOfferStatus(o.expiryDate, todayIso) !== 'expired');
  const expiringSoon = live.filter(
    (o) => computeOfferStatus(o.expiryDate, todayIso) === 'expiring_soon'
  );

  if (offers.length === 0) {
    if (language === 'hi') {
      return 'अभी आपके जुड़े SMS या ईमेल में Paytm, PhonePe, Google Pay या Amazon Pay का कोई कैशबैक या पेमेंट ऑफर नहीं मिला है।';
    }
    if (language === 'en') {
      return 'No payment-app cashback, discount, or reward offers were found in your connected messages yet.';
    }
    return 'Abhi aapke connected messages mein Paytm, PhonePe, Google Pay ya Amazon Pay ka koi cashback ya payment offer nahi mila hai.';
  }

  const topPreview = live
    .slice(0, 3)
    .map(
      (o) =>
        `${o.paymentPlatform}${o.merchantName ? ` (${o.merchantName})` : ''} – ${formatOfferHeadlineValue(o)}`
    )
    .join(', ');

  if (language === 'hi') {
    return `आपके पास ${live.length} सक्रिय पेमेंट ऐप ऑफर हैं${expiringSoon.length > 0 ? `, जिनमें से ${expiringSoon.length} जल्द समाप्त होने वाले हैं` : ''}। प्रमुख ऑफर: ${topPreview}।`;
  }
  if (language === 'en') {
    return `You have ${live.length} active payment-app ${live.length === 1 ? 'offer' : 'offers'}${expiringSoon.length > 0 ? `, with ${expiringSoon.length} expiring soon` : ''}. Top offers: ${topPreview}.`;
  }
  return `Aapke paas ${live.length} active payment app offers hain${expiringSoon.length > 0 ? `, jinmein se ${expiringSoon.length} jaldi expire hone wale hain` : ''}. Mukhya offers: ${topPreview}.`;
}

export function answerCashbackOfferVoiceQuery(params: {
  question: string;
  language: string;
  offers: PaymentOfferRecord[];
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

  const mentionsPlatform =
    /\b(paytm|phone\s*pe|google\s*pay|gpay|amazon\s*pay|bhim|cred|mobikwik)\b/i.test(q);
  const mentionsOfferTopic =
    /\b(cashback|cash\s*back|offer|offers|discount|reward|scratch\s*card)\b|कैशबैक|ऑफर|डिस्काउंट|छूट/i.test(
      q
    );

  // Check if user asks about a known merchant alongside cashback/offer/shopping
  const mentionedMerchant = KNOWN_MERCHANTS.find((m) => m.rx.test(q))?.name ?? null;

  if (!mentionsOfferTopic && !mentionsPlatform) {
    return { matched: false, answer: '', referencedMessageIds: [], safetyNote: '' };
  }

  // Do not hijack AutoPay or Recharge expiry questions unless offer/cashback/discount/reward is asked
  if (
    (/\b(auto-?pay|mandate)\b/i.test(q) || /\b(recharge\s+kab\s+expire|last\s+recharge)\b/i.test(q)) &&
    !mentionsOfferTopic
  ) {
    return { matched: false, answer: '', referencedMessageIds: [], safetyNote: '' };
  }

  const activeOrValid = params.offers.filter(
    (o) => computeOfferStatus(o.expiryDate, todayIso) !== 'expired'
  );

  // Filter by specific payment platform if requested
  const requestedPlatform = detectPaymentOfferPlatform(q, '');
  if (requestedPlatform) {
    const platMatches = activeOrValid.filter(
      (o) => o.paymentPlatform.toLowerCase() === requestedPlatform.toLowerCase()
    );
    const refs = platMatches
      .map((o) => o.sourceMessageId)
      .filter((id): id is string => Boolean(id))
      .slice(0, 4);

    if (platMatches.length === 0) {
      return {
        matched: true,
        answer: isEn
          ? `There are currently no active ${requestedPlatform} offers found in your messages.`
          : isHi
            ? `अभी आपके संदेशों में ${requestedPlatform} का कोई सक्रिय ऑफर नहीं मिला है।`
            : `Abhi aapke messages mein ${requestedPlatform} ka koi active offer nahi mila hai.`,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const details = platMatches
      .map((o) => {
        const val = formatOfferHeadlineValue(o);
        const merch = o.merchantName ? ` on ${o.merchantName}` : ` (${o.applicableActivity})`;
        const exp = o.expiryDate ? `, valid until ${formatFinanceDate(o.expiryDate)}` : '';
        return `${val}${merch}${exp}`;
      })
      .join('; ');

    return {
      matched: true,
      answer: isEn
        ? `You have ${platMatches.length} ${requestedPlatform} ${platMatches.length === 1 ? 'offer' : 'offers'}: ${details}.`
        : isHi
          ? `${requestedPlatform} के ${platMatches.length} ऑफर उपलब्ध हैं: ${details}।`
          : `${requestedPlatform} ke ${platMatches.length} active offers hain: ${details}.`,
      referencedMessageIds: refs,
      safetyNote: '',
    };
  }

  // Filter by specific merchant (e.g., "Myntra par shopping karne ke liye koi cashback hai?")
  if (mentionedMerchant) {
    const merchMatches = activeOrValid.filter(
      (o) =>
        o.merchantName?.toLowerCase() === mentionedMerchant.toLowerCase() ||
        o.rawText.toLowerCase().includes(mentionedMerchant.toLowerCase())
    );
    const refs = merchMatches
      .map((o) => o.sourceMessageId)
      .filter((id): id is string => Boolean(id))
      .slice(0, 4);

    if (merchMatches.length === 0) {
      return {
        matched: true,
        answer: isEn
          ? `No active payment-app cashback or discount offer was found for ${mentionedMerchant} in your messages.`
          : isHi
            ? `आपके संदेशों में ${mentionedMerchant} के लिए कोई सक्रिय कैशबैक या डिस्काउंट ऑफर नहीं मिला।`
            : `Aapke messages mein ${mentionedMerchant} ke liye abhi koi active cashback ya discount offer nahi mila hai.`,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const first = merchMatches[0];
    const val = formatOfferHeadlineValue(first);
    const expStr = first.expiryDate ? formatFinanceDate(first.expiryDate) : null;
    return {
      matched: true,
      answer: isEn
        ? `Yes! On ${mentionedMerchant}, you have a ${first.paymentPlatform} offer for ${val}${first.minimumTransactionAmount ? ` (min order ${formatFinanceInr(first.minimumTransactionAmount)})` : ''}${expStr ? `, valid until ${expStr}` : ''}.`
        : isHi
          ? `जी हाँ! ${mentionedMerchant} पर ${first.paymentPlatform} से ${val} का ऑफर है${first.minimumTransactionAmount ? ` (न्यूनतम ऑर्डर ${formatFinanceInr(first.minimumTransactionAmount)})` : ''}${expStr ? `, ${expStr} तक वैध` : ''}।`
          : `Haan! ${mentionedMerchant} par shopping ke liye ${first.paymentPlatform} ka ${val} offer hai${first.minimumTransactionAmount ? ` (min order ${formatFinanceInr(first.minimumTransactionAmount)})` : ''}${expStr ? `, jo ${expStr} tak valid hai` : ''}.`,
      referencedMessageIds: refs,
      safetyNote: '',
    };
  }

  // Expiring soon query (e.g., "Kaun sa offer expire hone wala hai?")
  if (/expir|khatam|samapt|hone wala|ending|जल्द|समाप्त|एक्सपायर/i.test(q)) {
    const expiring = activeOrValid.filter(
      (o) => computeOfferStatus(o.expiryDate, todayIso) === 'expiring_soon'
    );
    const listToCite =
      expiring.length > 0
        ? expiring
        : activeOrValid.filter((o) => Boolean(o.expiryDate)).slice(0, 2);

    if (listToCite.length === 0) {
      return {
        matched: true,
        answer: isEn
          ? 'None of your stored payment-app offers have an upcoming expiry date mentioned.'
          : isHi
            ? 'आपके किसी भी पेमेंट ऑफर में जल्द समाप्त होने वाली तारीख नहीं मिली है।'
            : 'Abhi kisi bhi saved payment offer ki jaldi expire hone wali date mention nahi hai.',
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const lines = listToCite.map((o) => {
      const daysLeft = diffDaysIso(o.expiryDate!, todayIso);
      const val = formatOfferHeadlineValue(o);
      const merch = o.merchantName ? ` (${o.merchantName})` : '';
      if (isEn) {
        return `${o.paymentPlatform}${merch} ${val} expires ${daysLeft === 0 ? 'today' : `in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`} (${formatFinanceDate(o.expiryDate)})`;
      }
      if (isHi) {
        return `${o.paymentPlatform}${merch} का ${val} ऑफर ${daysLeft === 0 ? 'आज' : `${daysLeft} दिन में`} (${formatFinanceDate(o.expiryDate)}) समाप्त होगा`;
      }
      return `${o.paymentPlatform}${merch} ka ${val} offer ${daysLeft === 0 ? 'aaj' : `${daysLeft} din mein`} (${formatFinanceDate(o.expiryDate)}) expire hoga`;
    });

    return {
      matched: true,
      answer: `${lines.join('. ')}.`,
      referencedMessageIds: listToCite
        .map((o) => o.sourceMessageId)
        .filter((id): id is string => Boolean(id)),
      safetyNote: '',
    };
  }

  // General offers summary ("Mujhe kaun-kaun se cashback offers mile hain?")
  if (activeOrValid.length === 0) {
    return {
      matched: true,
      answer: buildCashbackOffersSpokenSummary({
        offers: params.offers,
        language: (params.language as LanguageCode) || 'hinglish',
        todayIso,
      }),
      referencedMessageIds: [],
      safetyNote: '',
    };
  }

  const listSummary = activeOrValid
    .slice(0, 4)
    .map((o) => {
      const val = formatOfferHeadlineValue(o);
      const merch = o.merchantName ? ` on ${o.merchantName}` : ` (${o.applicableActivity})`;
      return `${o.paymentPlatform} – ${val}${merch}`;
    })
    .join('; ');

  return {
    matched: true,
    answer: isEn
      ? `You have ${activeOrValid.length} payment-app offers: ${listSummary}.`
      : isHi
        ? `आपको ${activeOrValid.length} पेमेंट ऐप ऑफर मिले हैं: ${listSummary}।`
        : `Aapko ${activeOrValid.length} cashback aur payment offers mile hain: ${listSummary}.`,
    referencedMessageIds: activeOrValid
      .map((o) => o.sourceMessageId)
      .filter((id): id is string => Boolean(id))
      .slice(0, 4),
    safetyNote: '',
  };
}
