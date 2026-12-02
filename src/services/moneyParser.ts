import type {
  CategoryBreakdownItem,
  LanguageCode,
  MoneyPeriodFilter,
  PaymentTransaction,
  RepeatedSpendingItem,
  SmsConnectionMode,
  SpendingCategory,
  VaaniMessage,
} from '../types/vaani';
import { DEMO_PAYMENT_SMS } from '../data/demoData';
import { getLocalTodayIso } from './autopayRechargeParser';

const REFERENCE_TODAY_ISO = '2026-11-22';

function getOffsetLocalIso(daysAgo: number, baseDate: Date = new Date()): string {
  const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - daysAgo);
  return getLocalTodayIso(dt);
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function inferDateIsoFromLabel(dateLabel: string, isDemo: boolean): string {
  const lower = dateLabel.toLowerCase();
  if (lower.includes('today')) {
    return isDemo ? '2026-11-19' : getLocalTodayIso();
  }
  if (lower.includes('yesterday')) {
    return isDemo ? '2026-11-18' : getOffsetLocalIso(1);
  }
  const match = dateLabel.match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
  if (match) {
    const day = match[1].padStart(2, '0');
    const months: Record<string, string> = {
      jan: '01',
      feb: '02',
      mar: '03',
      apr: '04',
      may: '05',
      jun: '06',
      jul: '07',
      aug: '08',
      sep: '09',
      oct: '10',
      nov: '11',
      dec: '12',
    };
    const m = months[match[2].toLowerCase()];
    if (m) return `${match[3]}-${m}-${day}`;
  }
  return isDemo ? REFERENCE_TODAY_ISO : getLocalTodayIso();
}

function classifySpending(text: string): {
  category: SpendingCategory;
  purpose: string;
  repeatKey?: string;
} {
  const lower = text.toLowerCase();

  if (/biryani/.test(lower)) {
    return { category: 'Food', purpose: 'Biryani', repeatKey: 'biryani' };
  }
  if (/restaurant|dhaba|sweet|chai|tea|food|zomato|swiggy|tiffin/.test(lower)) {
    return { category: 'Food', purpose: 'Food & Meals' };
  }
  if (/auto|rickshaw|bus|train|irctc|upsrtc|uber|ola|cab|ticket|travel|metro/.test(lower)) {
    return { category: 'Travel', purpose: 'Travel & Tickets', repeatKey: 'travel' };
  }
  if (/electricity|uppcl|water|jal|gas|recharge|jio|airtel|prepaid|bill|dth/.test(lower)) {
    return { category: 'Bills', purpose: 'Utility / Recharge Bill' };
  }
  if (/kirana|vastra|store|bhandar|medical|medicine|mart|amazon|flipkart|shopping|shawl/.test(lower)) {
    return { category: 'Shopping', purpose: 'Groceries & Shopping' };
  }
  return { category: 'Transfers', purpose: 'Person / Family Transfer' };
}

function extractCounterparty(text: string, direction: 'received' | 'spent', fallbackSender: string): string {
  if (direction === 'spent') {
    const paidMatch = text.match(/(?:paid to|transfer to|sent to)\s+([A-Za-z0-9\s.&-]+?)(?:\s+via|\s+ref|\s+on|\s*\(|$|\.)/i);
    if (paidMatch?.[1]) return toTitleCase(paidMatch[1].trim());
  } else {
    const fromMatch = text.match(/(?:received from|from)\s+([A-Za-z0-9\s.&-]+?)(?:\s+via|\s+ref|\s+on|\s*\(|$|\.)/i);
    if (fromMatch?.[1]) return toTitleCase(fromMatch[1].trim());
    const towardsMatch = text.match(/towards\s+([A-Za-z0-9\s/&.-]+?)(?:\s*\(|\s+transfer|\.|$)/i);
    if (towardsMatch?.[1]) return toTitleCase(towardsMatch[1].trim());
  }
  return fallbackSender.replace(/\([^)]*\)/g, '').trim();
}

function extractParentheticalPurpose(text: string): string | null {
  const m = text.match(/\(([^)]+)\)\s*\.?\s*(?:-\s*SBI)?$/i);
  if (m?.[1] && !/ref|ad-|vm-|jd-/i.test(m[1])) {
    return m[1].trim();
  }
  return null;
}

function parseRawPaymentAlert(params: {
  id: string;
  sourceMessageId?: string;
  rawText: string;
  sender: string;
  dateIso: string;
  dateLabel: string;
  channel: 'Demo SMS' | 'Demo Email' | 'Gmail';
  isDemo: boolean;
}): PaymentTransaction | null {
  const lower = params.rawText.toLowerCase();

  // Ignore AutoPay mandate registrations, pre-debit/upcoming reminders, failed, or cancelled mandate alerts
  if (
    /\b(auto-?pay|e-?mandate|upi\s*mandate|mandate|standing\s*instruction)\b/i.test(lower) &&
    (
      /\b(registered|activated|created|cancelled|canceled|revoked|discontinued|failed|bounced|declined|will\s*be\s*(?:auto-)?debited|scheduled\s*for|pre-?debit|upcoming|maximum\s*amount)\b/i.test(lower) ||
      !/\b(debited|paid|completed|succeeded)\b/i.test(lower)
    ) &&
    !/\b(has\s*been\s*debited|successfully\s*debited|debited\s*by\s*(?:rs|inr|₹))\b/i.test(lower)
  ) {
    return null;
  }

  // Ignore promotional cashback / discount / reward offer messages (handled in Cashback & Offers)
  if (
    /\b(cashback|instant\s*discount|scratch\s*card|reward\s*points|eligible\s*(?:transaction|purchase|order)|valid\s*(?:till|until|upto))\b/i.test(
      lower
    ) &&
    !/\b(debited|credited|withdrawn)\b/i.test(lower)
  ) {
    return null;
  }

  // Ignore lottery/scam/gambling spam phrases even if they mention currency figures
  if (
    /\b(lottery|lucky\s*draw|kbc\s*winner|jackpot|bumper\s*prize|pre-?approved\s*(?:instant\s*)?loan|rummy\s*circle|online\s*casino|betting\s*bonus|customs\s*held|pay\s*to\s*release|tax\s*refund)\b/i.test(
      lower
    )
  ) {
    return null;
  }

  const isCredited = /\b(credited|received|deposited)\b/i.test(lower);
  const isDebited = /\b(debited|paid|sent|withdrawn|spent|transfer to)\b/i.test(lower);

  // Ignore due reminders that aren't completed payments
  if (!isCredited && !isDebited) return null;
  if (/\bdue today\b|\bwas due\b|\bbooked for\b/i.test(lower) && !isDebited) return null;

  const amtMatch = params.rawText.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!amtMatch) return null;
  const amount = Number(amtMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const direction: 'received' | 'spent' = isCredited && !isDebited ? 'received' : 'spent';
  const counterparty = extractCounterparty(params.rawText, direction, params.sender);
  const classified = classifySpending(params.rawText);
  const parenPurpose = extractParentheticalPurpose(params.rawText);

  return {
    id: params.id,
    sourceMessageId: params.sourceMessageId,
    direction,
    amount,
    counterparty,
    purpose:
      direction === 'received'
        ? parenPurpose || counterparty
        : parenPurpose || classified.purpose,
    repeatKey:
      direction === 'spent'
        ? classified.repeatKey || counterparty.toLowerCase()
        : undefined,
    category: classified.category,
    dateIso: params.dateIso,
    dateLabel: params.dateLabel,
    channel: params.channel,
    rawText: params.rawText,
    isDemo: params.isDemo,
  };
}

export function extractPaymentTransactions(
  activeMessages: VaaniMessage[],
  smsMode: SmsConnectionMode
): PaymentTransaction[] {
  const results: PaymentTransaction[] = [];

  for (const msg of activeMessages) {
    const parsed = parseRawPaymentAlert({
      id: `tx-${msg.id}`,
      sourceMessageId: msg.id,
      rawText: `${msg.title}. ${msg.originalText}`,
      sender: msg.sender,
      dateIso: inferDateIsoFromLabel(msg.dateLabel, msg.isDemo),
      dateLabel: msg.dateLabel,
      channel: msg.channel,
      isDemo: msg.isDemo,
    });
    if (parsed) results.push(parsed);
  }

  if (smsMode === 'demo_simulated') {
    for (const rec of DEMO_PAYMENT_SMS) {
      const parsed = parseRawPaymentAlert({
        id: rec.id,
        rawText: rec.rawText,
        sender: rec.sender,
        dateIso: rec.dateIso,
        dateLabel: rec.dateLabel,
        channel: rec.channel,
        isDemo: true,
      });
      if (parsed) results.push(parsed);
    }
  }

  return results.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
}

export function filterTransactionsByPeriod(
  transactions: PaymentTransaction[],
  period: MoneyPeriodFilter,
  customStart: string,
  customEnd: string
): PaymentTransaction[] {
  const todayIso = getLocalTodayIso();
  const effectiveEnd = todayIso > REFERENCE_TODAY_ISO ? todayIso : REFERENCE_TODAY_ISO;
  const hasLiveTx = transactions.some((t) => !t.isDemo);
  const hasDemoOnly = transactions.length > 0 && transactions.every((t) => t.isDemo);

  let start = hasDemoOnly ? '2026-11-01' : getOffsetLocalIso(31);
  let end = effectiveEnd;

  if (period === 'week') {
    start = hasDemoOnly && !hasLiveTx ? '2026-11-16' : getOffsetLocalIso(6);
  } else if (period === 'month') {
    start = hasDemoOnly && !hasLiveTx ? '2026-11-01' : getOffsetLocalIso(31);
  } else if (period === 'six_months') {
    start = hasDemoOnly && !hasLiveTx ? '2026-05-23' : getOffsetLocalIso(183);
  } else if (period === 'year') {
    start = hasDemoOnly && !hasLiveTx ? '2025-11-23' : getOffsetLocalIso(365);
  } else if (period === 'custom') {
    start = customStart || (hasDemoOnly ? '2026-11-01' : getOffsetLocalIso(31));
    end = customEnd || effectiveEnd;
  }

  return transactions.filter((t) => t.dateIso >= start && t.dateIso <= end);
}

export function summarizeTransactions(transactions: PaymentTransaction[]): {
  totalReceived: number;
  totalSpent: number;
  receivedCount: number;
  spentCount: number;
  breakdown: CategoryBreakdownItem[];
  repeatedSpending: RepeatedSpendingItem[];
} {
  let totalReceived = 0;
  let totalSpent = 0;
  let receivedCount = 0;
  let spentCount = 0;

  const categoryMap = new Map<SpendingCategory, { total: number; count: number }>();
  const repeatMap = new Map<
    string,
    { label: string; purpose: string; total: number; count: number; category: SpendingCategory }
  >();

  for (const tx of transactions) {
    if (tx.direction === 'received') {
      totalReceived += tx.amount;
      receivedCount += 1;
    } else {
      totalSpent += tx.amount;
      spentCount += 1;

      const prevCat = categoryMap.get(tx.category) ?? { total: 0, count: 0 };
      categoryMap.set(tx.category, {
        total: prevCat.total + tx.amount,
        count: prevCat.count + 1,
      });

      const key = tx.repeatKey || tx.counterparty.toLowerCase();
      const prevRep = repeatMap.get(key) ?? {
        label: key === 'biryani' ? 'biryani' : tx.counterparty,
        purpose: tx.purpose,
        total: 0,
        count: 0,
        category: tx.category,
      };
      repeatMap.set(key, {
        ...prevRep,
        total: prevRep.total + tx.amount,
        count: prevRep.count + 1,
      });
    }
  }

  const breakdown: CategoryBreakdownItem[] = Array.from(categoryMap.entries())
    .map(([category, data]) => ({
      category,
      totalAmount: data.total,
      count: data.count,
      percentage: totalSpent > 0 ? Math.round((data.total / totalSpent) * 100) : 0,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const repeatedSpending: RepeatedSpendingItem[] = Array.from(repeatMap.entries())
    .filter(([, data]) => data.count >= 2)
    .map(([key, data]) => ({
      key,
      label: data.label,
      purpose: data.purpose,
      totalAmount: data.total,
      count: data.count,
      category: data.category,
    }))
    .sort((a, b) => b.count - a.count || b.totalAmount - a.totalAmount);

  return {
    totalReceived,
    totalSpent,
    receivedCount,
    spentCount,
    breakdown,
    repeatedSpending,
  };
}

export function buildSpokenMoneySummary(params: {
  language: LanguageCode;
  period: MoneyPeriodFilter;
  totalReceived: number;
  totalSpent: number;
  transactions: PaymentTransaction[];
  repeatedSpending: RepeatedSpendingItem[];
}): string {
  const { language, period, totalReceived, totalSpent, transactions, repeatedSpending } =
    params;

  const periodLabelEn: Record<MoneyPeriodFilter, string> = {
    week: 'this week',
    month: 'this month',
    six_months: 'in the last 6 months',
    year: 'this year',
    custom: 'in your selected dates',
  };
  const periodLabelHinglish: Record<MoneyPeriodFilter, string> = {
    week: 'is hafte',
    month: 'is mahine',
    six_months: 'pichle 6 mahine mein',
    year: 'is saal',
    custom: 'chuni hui tareekhon mein',
  };
  const periodLabelHi: Record<MoneyPeriodFilter, string> = {
    week: 'इस हफ्ते',
    month: 'इस महीने',
    six_months: 'पिछले 6 महीने में',
    year: 'इस साल',
    custom: 'चुनी गई तारीखों में',
  };

  const shonuTx = transactions.find(
    (t) => t.direction === 'spent' && t.counterparty.toLowerCase().includes('shonu')
  );
  const amitTx = transactions.find(
    (t) => t.direction === 'received' && t.counterparty.toLowerCase().includes('amit')
  );
  const topRepeat = repeatedSpending[0];

  if (language === 'hi') {
    const parts = [
      `${periodLabelHi[period]} आपके खाते में कुल ${formatInr(totalReceived)} आए और ${formatInr(totalSpent)} खर्च हुए।`,
    ];
    if (amitTx) {
      parts.push(`आपको ${amitTx.counterparty} से ${formatInr(amitTx.amount)} मिले।`);
    }
    if (shonuTx) {
      parts.push(`आपने Shonu को ${formatInr(shonuTx.amount)} भेजे।`);
    }
    if (topRepeat) {
      parts.push(
        `आपने ${topRepeat.label} पर ${topRepeat.count} बार में कुल ${formatInr(topRepeat.totalAmount)} खर्च किए।`
      );
    }
    return parts.join(' ');
  }

  if (language === 'en') {
    const parts = [
      `Total money received ${periodLabelEn[period]} is ${formatInr(totalReceived)}, and total spent is ${formatInr(totalSpent)}.`,
    ];
    if (amitTx) {
      parts.push(`You received ${formatInr(amitTx.amount)} from ${amitTx.counterparty}.`);
    }
    if (shonuTx) {
      parts.push(`You sent ${formatInr(shonuTx.amount)} to Shonu.`);
    }
    if (topRepeat) {
      parts.push(
        `You spent ${formatInr(topRepeat.totalAmount)} on ${topRepeat.label} across ${topRepeat.count} transactions.`
      );
    }
    return parts.join(' ');
  }

  // Hinglish default
  const parts = [
    `${periodLabelHinglish[period]} aapke khate mein kul ${formatInr(totalReceived)} aaye aur ${formatInr(totalSpent)} kharch hue.`,
  ];
  if (amitTx) {
    parts.push(`Aapko ${amitTx.counterparty} se ${formatInr(amitTx.amount)} mile.`);
  }
  if (shonuTx) {
    parts.push(`Aapne Shonu ko ${formatInr(shonuTx.amount)} bheje.`);
  }
  if (topRepeat) {
    parts.push(
      `Aapne ${topRepeat.label} par ${topRepeat.count} baar mein ${formatInr(topRepeat.totalAmount)} kharch kiye.`
    );
  }
  return parts.join(' ');
}
