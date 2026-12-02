import type {
  GmailCategoryFilter,
  GmailDateFilterPreset,
  GmailEmailAttachment,
  GmailEmailCategory,
} from '../types/vaani';

export const GMAIL_CATEGORY_OPTIONS: GmailCategoryFilter[] = [
  'All Emails',
  'Personal',
  'Offers & Promotions',
  'Professional / Work',
  'Social',
  'Finance & Banking',
  'Travel & Bookings',
  'Other',
];

export const GMAIL_PRIMARY_CATEGORIES: GmailEmailCategory[] = [
  'Personal',
  'Offers & Promotions',
  'Professional / Work',
  'Social',
  'Finance & Banking',
  'Travel & Bookings',
  'Other',
];

export type GmailOlderGroupKey =
  | 'yesterday'
  | 'previous_7_days'
  | 'previous_30_days'
  | 'older';

export const GMAIL_OLDER_GROUP_META: Array<{
  key: GmailOlderGroupKey;
  label: string;
}> = [
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'previous_7_days', label: 'Previous 7 Days' },
  { key: 'previous_30_days', label: 'Previous 30 Days' },
  { key: 'older', label: 'Older' },
];

export function classifyGmailEmailDeterministic(input: {
  subject: string;
  senderName: string;
  senderEmail: string;
  snippet: string;
  textBody?: string;
  labelIds?: string[];
  listUnsubscribe?: string;
}): GmailEmailCategory {
  const labelIds = input.labelIds ?? [];
  const emailLower = (input.senderEmail || '').toLowerCase();
  const senderLower = (input.senderName || '').toLowerCase();
  const subjectLower = (input.subject || '').toLowerCase();
  const bodySample = `${input.snippet || ''} ${(input.textBody || '').slice(0, 700)}`.toLowerCase();
  const combined = `${subjectLower} ${senderLower} ${emailLower} ${bodySample}`;

  // 1. Travel & Bookings (check before generic finance/promo so ticket receipts & PNRs go to Travel)
  if (
    /\b(irctc|pnr|boarding pass|e-?ticket|flight\s*(no|number|booking|confirmation)|train\s*(no|number|ticket)|makemytrip|goibibo|cleartrip|yatra|easemytrip|indigo|air india|vistara|akasa|spicejet|redbus|oyo|airbnb|booking\.com|hotel\s+reservation|check-?in\s+(open|time|reminder)|itinerary|trip\s+confirmation)\b/i.test(
      combined
    )
  ) {
    return 'Travel & Bookings';
  }

  // 2. Finance & Banking
  if (
    /\b(bank|sbi|hdfc|icici|axis bank|kotak|pnb|bob|upi|neft|imps|rtgs|debited|credited|account\s*(statement|balance|summary|number|ending)|credit\s*card|debit\s*card|transaction\s*alert|autopay|mandate|invoice|receipt|tax\s*return|itr|gst|tds|mutual\s*fund|sip|demat|zerodha|groww|upstox|insurance\s*(premium|policy|renewal)|loan\s*emi|electricity\s*bill|water\s*bill|broadband\s*bill|gas\s*bill|recharge\s*(confirmed|successful|expiring)|razorpay|paytm|phonepe|gpay|google\s*pay)\b/i.test(
      combined
    )
  ) {
    return 'Finance & Banking';
  }

  // 3. Social
  if (
    labelIds.includes('CATEGORY_SOCIAL') ||
    /\b(linkedin\.com|facebookmail\.com|instagram\.com|twitter\.com|x\.com|youtube\.com|reddit\.com|quora\.com|pinterest\.com|discord\.com|snapchat\.com)\b/i.test(
      emailLower
    ) ||
    /\b(new follower|connection request|sent you a message on|mentioned you in a post|liked your post|commented on your|friend request|invitation to connect)\b/i.test(
      combined
    )
  ) {
    return 'Social';
  }

  // 4. Offers & Promotions
  if (
    labelIds.includes('CATEGORY_PROMOTIONS') ||
    /\b(\d{1,2}%\s*off|flat\s*₹?\d+\s*off|cashback|coupon\s*code|promo\s*code|use\s*code|flash\s*sale|mega\s*sale|festive\s*sale|clearance\s*sale|limited\s*time\s*offer|exclusive\s*deal|shop\s*now|grab\s*the\s*deal|discount\s*voucher|big\s*billion|great\s*indian\s*festival|special\s*offer)\b/i.test(
      combined
    ) ||
    (/\b(sale|offer|deal|discount|rewards)\b/i.test(subjectLower) &&
      (Boolean(input.listUnsubscribe) || /noreply|no-reply|marketing|promo|offers|deals/i.test(emailLower)))
  ) {
    return 'Offers & Promotions';
  }

  // 5. Professional / Work
  if (
    /\b(interview|offer\s*letter|onboarding|hr\s*team|human\s*resources|payroll|salary\s*slip|payslip|appraisal|performance\s*review|meeting\s*invite|calendar\s*invitation|google\s*meet|zoom\s*meeting|microsoft\s*teams|slack|jira|confluence|asana|trello|notion|github|gitlab|pull\s*request|commit|sprint|standup|project\s*(update|proposal|review|deadline)|client\s*feedback|quarterly\s*report|resume|shortlisted|recruitment)\b/i.test(
      combined
    )
  ) {
    return 'Professional / Work';
  }

  // 6. Personal (direct human/personal sender domains or conversational content without bulk marketing signals)
  const isPersonalWebmail = /@(gmail\.com|googlemail\.com|yahoo\.(com|co\.in|in)|outlook\.com|hotmail\.com|icloud\.com|live\.com|rediffmail\.com)$/i.test(
    emailLower
  );
  const looksBulkAutomated =
    Boolean(input.listUnsubscribe) ||
    /^(no-?reply|noreply|donotreply|notifications?|alerts?|support|newsletter|digest|marketing|updates?|info|team)@/i.test(
      emailLower
    ) ||
    labelIds.includes('CATEGORY_FORUMS');

  if ((isPersonalWebmail && !looksBulkAutomated) || labelIds.includes('CATEGORY_PERSONAL')) {
    // Only tag as Personal if not bulk/automated; otherwise uncertain goes to Other
    if (!looksBulkAutomated) {
      return 'Personal';
    }
  }

  if (
    /\b(family|papa|mummy|maa|bhaiya|didi|uncle|aunty|birthday|anniversary|wedding|home\s*visit|school\s*parent|pta\s*meeting)\b/i.test(
      combined
    ) &&
    !looksBulkAutomated
  ) {
    return 'Personal';
  }

  // 7. Uncertain or general updates -> Other
  return 'Other';
}

export function extractGmailHighlights(input: {
  subject: string;
  snippet: string;
  textBody?: string;
  attachments?: GmailEmailAttachment[];
}): string | undefined {
  const source = `${input.subject || ''} ${input.snippet || ''} ${(input.textBody || '').slice(0, 1200)}`
    .replace(/\s+/g, ' ')
    .trim();

  if (!source) {
    if (input.attachments && input.attachments.length > 0) {
      return `${input.attachments.length} attachment${input.attachments.length > 1 ? 's' : ''}`;
    }
    return undefined;
  }

  const parts: string[] = [];

  // Extract explicit currency amounts present in the text
  const amountMatch = source.match(/(?:₹|Rs\.?|INR)\s*[\d,]+(?:\.\d{1,2})?/i);
  if (amountMatch) {
    parts.push(`Amount: ${amountMatch[0].replace(/\s+/g, ' ').trim()}`);
  }

  // Extract PNR / Order / Booking / Reference numbers if explicitly present
  const refMatch = source.match(
    /\b(PNR|Order\s*(?:ID|No\.?|#)?|Booking\s*(?:ID|Ref|No\.?)?|Ticket\s*(?:ID|No\.?)?|Ref(?:erence)?\s*(?:ID|No\.?)?)\s*[:#-]?\s*([A-Z0-9-]{5,18})\b/i
  );
  if (refMatch) {
    parts.push(`${refMatch[1].replace(/\s+/g, ' ').trim()}: ${refMatch[2]}`);
  }

  // Extract explicit due / scheduled / expiry date phrases
  const datePhraseMatch = source.match(
    /\b(?:due\s*(?:on|by)?|scheduled\s*(?:for|on)?|expires?\s*(?:on)?|valid\s*(?:till|until)|departure\s*(?:on)?)\s*[:\-]?\s*(\d{1,2}[\s/-](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\s,-]*\d{2,4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i
  );
  if (datePhraseMatch) {
    parts.push(datePhraseMatch[0].replace(/\s+/g, ' ').trim());
  }

  // Extract promo/coupon code if explicitly labeled
  const codeMatch = source.match(/\b(?:coupon|promo)\s*code\s*[:\-]?\s*([A-Z0-9]{4,16})\b/i);
  if (codeMatch) {
    parts.push(`Code: ${codeMatch[1]}`);
  }

  // Sensitive OTP reminder (never leak code in highlight)
  if (/\b(otp|one[\s-]?time[\s-]?password)\b/i.test(source)) {
    parts.push('Contains verification OTP (do not share)');
  }

  if (parts.length === 0 && input.attachments && input.attachments.length > 0) {
    parts.push(
      `${input.attachments.length} attachment${input.attachments.length > 1 ? 's' : ''} (${input.attachments[0].filename})`
    );
  }

  if (parts.length === 0) return undefined;
  return parts.slice(0, 2).join(' · ');
}

export function getLocalDateKeyFromDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalDatePartsFromMs(ms: number): {
  dateKey: string;
  dateLabel: string;
  timeLabel: string;
} {
  const d = new Date(Number.isFinite(ms) ? ms : Date.now());
  return {
    dateKey: getLocalDateKeyFromDate(d),
    dateLabel: d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    timeLabel: d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export function getGmailTimeBucket(
  receivedAtMs: number,
  now: Date = new Date()
): 'today' | GmailOlderGroupKey {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  const prev7Start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7).getTime();
  const prev30Start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30).getTime();

  if (receivedAtMs >= todayStart) {
    return 'today';
  }
  if (receivedAtMs >= yesterdayStart) {
    return 'yesterday';
  }
  if (receivedAtMs >= prev7Start) {
    return 'previous_7_days';
  }
  if (receivedAtMs >= prev30Start) {
    return 'previous_30_days';
  }
  return 'older';
}

export function matchesGmailDateFilter(
  receivedAtMs: number,
  preset: GmailDateFilterPreset,
  customStartDate?: string,
  customEndDate?: string,
  now: Date = new Date()
): boolean {
  if (preset === 'all') return true;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();

  switch (preset) {
    case 'today':
      return receivedAtMs >= startOfToday && receivedAtMs <= endOfToday;
    case 'yesterday': {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
      return receivedAtMs >= start && receivedAtMs < startOfToday;
    }
    case 'last_7_days': {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
      return receivedAtMs >= start && receivedAtMs <= endOfToday;
    }
    case 'last_30_days': {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();
      return receivedAtMs >= start && receivedAtMs <= endOfToday;
    }
    case 'this_month': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
      return receivedAtMs >= start && receivedAtMs <= end;
    }
    case 'previous_month': {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime();
      return receivedAtMs >= start && receivedAtMs <= end;
    }
    case 'custom': {
      let startMs = -Infinity;
      let endMs = Infinity;
      if (customStartDate && /^\d{4}-\d{2}-\d{2}$/.test(customStartDate)) {
        const [y, m, d] = customStartDate.split('-').map(Number);
        startMs = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
      }
      if (customEndDate && /^\d{4}-\d{2}-\d{2}$/.test(customEndDate)) {
        const [y, m, d] = customEndDate.split('-').map(Number);
        endMs = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
      }
      return receivedAtMs >= startMs && receivedAtMs <= endMs;
    }
    default:
      return true;
  }
}

export function formatAttachmentSize(sizeBytes: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return 'File';
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${Math.round(sizeBytes / 1024)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}
