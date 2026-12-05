import type {
  ActivityBucket,
  ActivityCategory,
  ActivityLifecycleStatus,
  ActivityRecord,
  ActivityReminderRecord,
  ActivityReminderType,
  FinanceSourceChannel,
  GmailEmailItem,
  LanguageCode,
  VaaniMessage,
} from '../types/vaani';
import {
  addDaysIso,
  diffDaysIso,
  formatFinanceDate,
  getLocalTodayIso,
  isValidIsoDate,
  parseAnyDateToIso,
  stableHashId,
} from './autopayRechargeParser.ts';

export const ACTIVITY_CATEGORIES: readonly ActivityCategory[] = [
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
] as const;

export const ALLOWED_ACTIVITY_CATEGORIES = new Set<ActivityCategory>(ACTIVITY_CATEGORIES);

export const ALLOWED_ACTIVITY_STATUSES = new Set<ActivityLifecycleStatus>([
  'pending',
  'ready',
  'scheduled',
  'completed',
  'cancelled',
]);

export const ACTIVITY_CATEGORY_SHORT_LABELS: Record<ActivityCategory, string> = {
  'Laundry and Dry Cleaning': 'Laundry',
  'Repairs and Maintenance': 'Repairs',
  'Medical Appointments': 'Medical',
  'Vehicle Servicing': 'Vehicle',
  'Courier and Parcel Collection': 'Courier',
  'Document Collection': 'Documents',
  'Shopping and Orders': 'Shopping',
  'Salon and Personal Services': 'Salon',
  'Library and Book Returns': 'Library',
  'Other Activities': 'Other',
};

export interface ActivityExtractionCandidateInput {
  id: string;
  title: string;
  sender: string;
  text: string;
  dateIso: string;
  channel: FinanceSourceChannel | 'Gmail Inbox';
  sourceMessageId?: string | null;
  sourceMessageTitle?: string | null;
  isDemo: boolean;
}

const OTP_OR_NOISE_EXCLUSION_REGEX =
  /\b(otp|one[\s-]?time\s*password|verification\s*code|cvv|mpin|upi\s*pin|password\s*reset|promo\s*code|unsubscribe|newsletter|cashback\s+offer|flat\s+\d+%\s+off)\b/i;

const PURE_FINANCE_NOISE_REGEX =
  /\b(debited\s+by|credited\s+by|available\s+bal|avail\s+bal|a\/c\s*xx|autopay\s+mandate|e-mandate|recharge\s+successful)\b/i;

interface CategoryRule {
  category: ActivityCategory;
  keywordRegex: RegExp;
  defaultTitle: string;
  defaultAction: string;
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    category: 'Laundry and Dry Cleaning',
    keywordRegex:
      /\b(laundry|dry[\s-]?clean(?:ing|ed)?|wash\s*(?:&|and)\s*fold|ironing|steam\s*press|garment\s*pickup|dhobi|clothes?\s*(?:are\s*)?(?:ready|washed|pressed|for\s*collection))\b/i,
    defaultTitle: 'Laundry Collection',
    defaultAction: 'Collect cleaned clothes from the laundry counter.',
  },
  {
    category: 'Repairs and Maintenance',
    keywordRegex:
      /\b(laptop\s*repair|phone\s*repair|mobile\s*repair|appliance\s*repair|ac\s*(?:service|repair)|washing\s*machine|refrigerator|plumber|electrician|carpenter|repair(?:ed)?|service\s*centre|service\s*center|technician\s*(?:visit|scheduled)|job\s*sheet|fix(?:ed)?\s*(?:and\s*)?ready)\b/i,
    defaultTitle: 'Repair & Maintenance Service',
    defaultAction: 'Check repair status or collect serviced device.',
  },
  {
    category: 'Medical Appointments',
    keywordRegex:
      /\b(doctor|clinic|hospital|dentist|dental|opd|consultation|follow[\s-]?up|checkup|check[\s-]?up|lab\s*report|blood\s*test|diagnostic|x[\s-]?ray|mri|ultrasound|physio(?:therapy)?|medical\s*appointment)\b/i,
    defaultTitle: 'Doctor Appointment',
    defaultAction: 'Attend scheduled medical appointment or collect lab report.',
  },
  {
    category: 'Vehicle Servicing',
    keywordRegex:
      /\b(vehicle\s*servic|car\s*servic|bike\s*servic|scooter\s*servic|two[\s-]?wheeler|four[\s-]?wheeler|garage|workshop|periodic\s*maintenance|oil\s*change|wheel\s*alignment|puc|tyre|brake\s*service|auto\s*service)\b/i,
    defaultTitle: 'Vehicle Servicing',
    defaultAction: 'Take vehicle for scheduled servicing or collect from service centre.',
  },
  {
    category: 'Courier and Parcel Collection',
    keywordRegex:
      /\b(courier|parcel|package|speed\s*post|india\s*post|bluedart|blue\s*dart|delhivery|dtdc|ecom\s*express|xpressbees|fedex|dhl|awb|waybill|locker\s*pickup|collection\s*cent(?:er|re)|hub\s*pickup|ready\s*for\s*collection)\b/i,
    defaultTitle: 'Courier Collection',
    defaultAction: 'Collect parcel from courier collection centre or receive delivery.',
  },
  {
    category: 'Document Collection',
    keywordRegex:
      /\b(passport|aadhaar|aadhar|pan\s*card|driving\s*licen[cs]e|voter\s*id|marksheet|degree\s*certificate|birth\s*certificate|rto|cheque\s*book|passbook|debit\s*card\s*ready|atm\s*card\s*ready|kyc\s*verification|document\s*(?:collection|verification|ready|pickup)|biometric\s*(?:appointment|slot))\b/i,
    defaultTitle: 'Document Collection',
    defaultAction: 'Visit centre with original ID proof to complete or collect documents.',
  },
  {
    category: 'Shopping and Orders',
    keywordRegex:
      /\b(order\s*(?:#|no\.?|id)?\s*[a-z0-9-]*\s*(?:ready\s*for\s*(?:store\s*)?pickup|out\s*for\s*delivery|arriving\s*(?:today|tomorrow|on))|store\s*pickup|click\s*(?:&|and)\s*collect|tailor|alteration\s*ready|optical|spectacles\s*ready|eyewear\s*ready)\b/i,
    defaultTitle: 'Order Pickup & Delivery',
    defaultAction: 'Collect store order or be available at the delivery address.',
  },
  {
    category: 'Salon and Personal Services',
    keywordRegex:
      /\b(salon|parlour|parlor|haircut|hair\s*spa|grooming|barber|facial|manicure|pedicure|beauty\s*appointment|spa\s*session)\b/i,
    defaultTitle: 'Salon Appointment',
    defaultAction: 'Visit the salon at your scheduled appointment slot.',
  },
  {
    category: 'Library and Book Returns',
    keywordRegex:
      /\b(library|book\s*return|return\s*(?:book|books)|issued\s*book|due\s*date\s*for\s*book|book\s*due|public\s*library|reading\s*room)\b/i,
    defaultTitle: 'Library Book Return',
    defaultAction: 'Return or renew borrowed book(s) before the due date.',
  },
];

const ACTIONABLE_INTENT_REGEX =
  /\b(ready\s*for\s*(?:pickup|collection|delivery)|available\s*(?:for\s*collection|at\s*(?:collection\s*)?cent(?:er|re)|for\s*pickup)|scheduled\s*(?:for|on|at)|appointment\s*(?:confirmed|booked|scheduled|reminder|on|for)|booking\s*(?:confirmed|scheduled)|collect\s*(?:today|tomorrow|by|before|on)|due\s*(?:today|tomorrow|on|by)|return\s*(?:by|before|on|tomorrow|today)|pick\s*up\s*(?:by|before|on|tomorrow|today)|arriving\s*(?:today|tomorrow|on)|visit\s*(?:scheduled|on|at)|slot\s*(?:booked|confirmed|at))\b/i;

function extractTimeLabel(text: string): string | null {
  const match = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  if (match?.[1]) {
    return match[1].toUpperCase().replace(/\s+/g, ' ');
  }
  const hrsMatch = text.match(/\b(\d{1,2}:\d{2})\s*hrs?\b/i);
  if (hrsMatch?.[1]) {
    return `${hrsMatch[1]} hrs`;
  }
  return null;
}

function extractRelativeOrExplicitDate(
  text: string,
  referenceDateIso: string
): { scheduledDateIso: string | null; deadlineIso: string | null } {
  const lower = text.toLowerCase();
  let explicitIso = parseAnyDateToIso(text, referenceDateIso);

  if (!explicitIso) {
    if (/\b(today|aaj)\b/i.test(lower)) {
      explicitIso = referenceDateIso;
    } else if (/\b(tomorrow|kal)\b/i.test(lower)) {
      explicitIso = addDaysIso(referenceDateIso, 1);
    } else if (/\bday\s+after\s+tomorrow\b/i.test(lower)) {
      explicitIso = addDaysIso(referenceDateIso, 2);
    }
  }

  let deadlineIso: string | null = null;
  const dueClause = text.match(
    /(?:due\s*(?:date|on|by)?|collect\s*(?:by|before|on)?|return\s*(?:by|before|on)?|pickup\s*(?:by|before|until)?|deadline[:\s]+|valid\s*(?:till|until)[:\s]+)([^.;\n]{3,40})/i
  );
  if (dueClause?.[1]) {
    const dueLower = dueClause[1].toLowerCase();
    if (/\b(today|aaj)\b/i.test(dueLower)) {
      deadlineIso = referenceDateIso;
    } else if (/\b(tomorrow|kal)\b/i.test(dueLower)) {
      deadlineIso = addDaysIso(referenceDateIso, 1);
    } else {
      deadlineIso = parseAnyDateToIso(dueClause[1], referenceDateIso);
    }
  }

  if (!deadlineIso && explicitIso) {
    deadlineIso = explicitIso;
  }

  return {
    scheduledDateIso: explicitIso ?? deadlineIso,
    deadlineIso: deadlineIso ?? explicitIso,
  };
}

function cleanServiceProvider(rawSender: string, text: string, fallback: string): string {
  const trimmed = rawSender
    .replace(/\([^)]*\)/g, '')
    .replace(/<[^>]+>/g, '')
    .trim();
  if (trimmed && trimmed.length >= 2 && trimmed.length <= 80 && !/^unknown$/i.test(trimmed)) {
    return trimmed;
  }
  const atMatch = text.match(/\b(?:at|from)\s+([A-Z][A-Za-z0-9&.\s]{2,40})/);
  if (atMatch?.[1]) {
    return atMatch[1].trim();
  }
  return fallback;
}

function inferActivityTitle(
  rule: CategoryRule | null,
  rawTitle: string,
  text: string
): string {
  const lower = `${rawTitle} ${text}`.toLowerCase();
  if (rule?.category === 'Repairs and Maintenance') {
    if (lower.includes('laptop')) return 'Laptop Repair';
    if (lower.includes('phone') || lower.includes('mobile')) return 'Phone Repair';
    if (lower.includes('ac ') || lower.includes('air conditioner')) return 'AC Servicing & Repair';
    if (lower.includes('plumber')) return 'Plumbing Maintenance';
    if (lower.includes('electrician')) return 'Electrical Maintenance';
  }
  if (rule?.category === 'Medical Appointments') {
    if (lower.includes('lab') || lower.includes('blood test') || lower.includes('report')) {
      return 'Lab Test / Report Collection';
    }
    if (lower.includes('dentist') || lower.includes('dental')) return 'Dental Appointment';
    return 'Doctor Appointment';
  }
  if (rule?.category === 'Document Collection') {
    if (lower.includes('passport')) return 'Passport Collection / Verification';
    if (lower.includes('aadhaar') || lower.includes('aadhar')) return 'Aadhaar Service Appointment';
    if (lower.includes('driving') || lower.includes('rto')) return 'Driving Licence / RTO Visit';
    if (lower.includes('cheque') || lower.includes('passbook') || lower.includes('debit card')) {
      return 'Bank Document / Card Collection';
    }
  }
  if (rule?.category === 'Library and Book Returns') {
    return 'Library Book Return';
  }
  if (rule) {
    return rule.defaultTitle;
  }
  const cleaned = rawTitle.trim().slice(0, 90);
  return cleaned || 'Scheduled Activity';
}

function inferRequiredAction(
  rule: CategoryRule | null,
  text: string,
  scheduledDateIso: string | null,
  scheduledTimeLabel: string | null,
  todayIso: string
): string {
  const cleanSentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);

  const actionSentence = cleanSentences.find((s) =>
    /\b(collect|pick\s*up|ready|scheduled|appointment|return|due|carry|bring|visit|available|arriving|drop)\b/i.test(
      s
    )
  );
  if (actionSentence) {
    return actionSentence.slice(0, 260);
  }

  const dateHint = scheduledDateIso
    ? scheduledDateIso === todayIso
      ? 'today'
      : scheduledDateIso === addDaysIso(todayIso, 1)
        ? 'tomorrow'
        : `on ${formatFinanceDate(scheduledDateIso)}`
    : '';
  const timeHint = scheduledTimeLabel ? ` at ${scheduledTimeLabel}` : '';
  const base = rule?.defaultAction ?? 'Review details and complete this activity.';
  return dateHint ? `${base.replace(/\.$/, '')} (${dateHint}${timeHint}).` : base;
}

function inferStatus(text: string): ActivityLifecycleStatus {
  if (/\b(cancelled|canceled|rescheduled\s*cancelled)\b/i.test(text)) {
    return 'cancelled';
  }
  if (/\b(completed|collected|delivered\s*successfully|returned\s*successfully)\b/i.test(text)) {
    return 'completed';
  }
  if (
    /\b(ready\s*for\s*(?:pickup|collection)|available\s*at\s*(?:collection\s*)?cent(?:er|re)|ready\s*to\s*collect|garments?\s*ready)\b/i.test(
      text
    )
  ) {
    return 'ready';
  }
  if (/\b(scheduled|appointment|booked|confirmed\s*(?:for|on|slot))\b/i.test(text)) {
    return 'scheduled';
  }
  return 'pending';
}

export function extractActivityFromSingleMessage(
  input: ActivityExtractionCandidateInput,
  todayIso: string = getLocalTodayIso()
): ActivityRecord | null {
  const combined = `${input.title} ${input.text}`.replace(/\s+/g, ' ').trim();
  if (!combined || combined.length < 15) return null;

  // Guardrails: never turn pure OTPs, promotions, or pure bank debit alerts into activities
  if (OTP_OR_NOISE_EXCLUSION_REGEX.test(combined) && !ACTIONABLE_INTENT_REGEX.test(combined)) {
    return null;
  }
  if (PURE_FINANCE_NOISE_REGEX.test(combined) && !/\b(order|courier|parcel|appointment|repair|laundry|library)\b/i.test(combined)) {
    return null;
  }

  const matchedRule = CATEGORY_RULES.find((r) => r.keywordRegex.test(combined)) ?? null;
  const hasActionSignal = ACTIONABLE_INTENT_REGEX.test(combined);
  const { scheduledDateIso, deadlineIso } = extractRelativeOrExplicitDate(combined, input.dateIso || todayIso);
  const scheduledTimeLabel = extractTimeLabel(combined);

  // Strict threshold: must have EITHER a domain category match + actionable signal/date,
  // OR explicit actionable booking/collection intent + an explicit date/time.
  if (matchedRule) {
    if (!hasActionSignal && !scheduledDateIso && !scheduledTimeLabel) {
      return null;
    }
  } else {
    if (!hasActionSignal || (!scheduledDateIso && !scheduledTimeLabel)) {
      return null;
    }
  }

  const category: ActivityCategory = matchedRule?.category ?? 'Other Activities';
  const title = inferActivityTitle(matchedRule, input.title, input.text);
  const serviceProvider = cleanServiceProvider(
    input.sender,
    combined,
    ACTIVITY_CATEGORY_SHORT_LABELS[category]
  );
  const status = inferStatus(combined);
  if (status === 'cancelled') return null;

  const targetDateKey = deadlineIso ?? scheduledDateIso ?? '';
  const dedupKey = `${category}|${serviceProvider.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 32)}|${targetDateKey}|${title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 32)}`;
  const id = stableHashId('act', dedupKey);
  const nowIso = new Date().toISOString();

  return {
    id,
    title: title.slice(0, 140),
    category,
    serviceProvider: serviceProvider.slice(0, 120),
    createdDateIso: isValidIsoDate(input.dateIso) ? input.dateIso : todayIso,
    scheduledDateIso,
    scheduledTimeLabel,
    deadlineIso,
    requiredAction: inferRequiredAction(
      matchedRule,
      input.text,
      scheduledDateIso,
      scheduledTimeLabel,
      todayIso
    ).slice(0, 280),
    status,
    notes: input.text.trim().slice(0, 480) || null,
    sourceType: input.isDemo ? 'demo' : 'detected_message',
    sourceChannel: input.channel,
    sourceMessageId: input.sourceMessageId ?? null,
    sourceMessageTitle: (input.sourceMessageTitle ?? input.title).slice(0, 140) || null,
    sourceFingerprint: dedupKey,
    isDemo: input.isDemo,
    deleted: false,
    completedAt: status === 'completed' ? nowIso : null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function extractActivitiesFromMessages(params: {
  messages: VaaniMessage[];
  gmailEmails?: GmailEmailItem[];
  todayIso?: string;
  includeDemoMessages?: boolean;
}): ActivityRecord[] {
  const todayIso = params.todayIso ?? getLocalTodayIso();
  const includeDemo = Boolean(params.includeDemoMessages);
  const candidates: ActivityExtractionCandidateInput[] = [];

  for (const m of params.messages) {
    if (!includeDemo && m.isDemo) continue;
    const msgDateIso = parseAnyDateToIso(m.dateLabel, todayIso) ?? (m.isToday ? todayIso : todayIso);
    candidates.push({
      id: m.id,
      title: m.title,
      sender: m.sender,
      text: m.originalText,
      dateIso: msgDateIso,
      channel: m.channel,
      sourceMessageId: m.id,
      sourceMessageTitle: m.title,
      isDemo: Boolean(m.isDemo),
    });
  }

  for (const em of params.gmailEmails ?? []) {
    if (!includeDemo && em.isDemo) continue;
    const text = (em.textBody || em.snippet || '').trim();
    if (!text) continue;
    candidates.push({
      id: em.id,
      title: em.subject,
      sender: em.senderName || em.senderEmail,
      text,
      dateIso: isValidIsoDate(em.dateKey) ? em.dateKey : todayIso,
      channel: 'Gmail Inbox',
      sourceMessageId: em.id,
      sourceMessageTitle: em.subject,
      isDemo: Boolean(em.isDemo),
    });
  }

  const deduped = new Map<string, ActivityRecord>();
  for (const candidate of candidates) {
    const extracted = extractActivityFromSingleMessage(candidate, todayIso);
    if (!extracted) continue;

    const existing = deduped.get(extracted.sourceFingerprint) ?? deduped.get(extracted.id);
    if (!existing) {
      deduped.set(extracted.sourceFingerprint, extracted);
      continue;
    }

    // Prefer richer record (has explicit scheduled time / date / sourceMessageId)
    deduped.set(extracted.sourceFingerprint, {
      ...existing,
      scheduledDateIso: existing.scheduledDateIso ?? extracted.scheduledDateIso,
      scheduledTimeLabel: existing.scheduledTimeLabel ?? extracted.scheduledTimeLabel,
      deadlineIso: existing.deadlineIso ?? extracted.deadlineIso,
      status:
        existing.status === 'pending' && extracted.status !== 'pending'
          ? extracted.status
          : existing.status,
      sourceMessageId: existing.sourceMessageId ?? extracted.sourceMessageId,
    });
  }

  return Array.from(deduped.values());
}

/**
 * Merges demo sample activities, persisted user/edited/tombstoned activities, and
 * auto-detected activities from connected messages without creating duplicates or
 * resurrecting deleted items.
 */
export function mergeActivities(params: {
  demoActivities: ActivityRecord[];
  storedActivities: ActivityRecord[];
  detectedActivities: ActivityRecord[];
}): ActivityRecord[] {
  const byId = new Map<string, ActivityRecord>();
  const seenFingerprints = new Set<string>();

  // 1. Stored user/edited/tombstoned activities win over defaults and auto-detected snapshots
  for (const item of params.storedActivities) {
    byId.set(item.id, item);
    if (item.sourceFingerprint) {
      seenFingerprints.add(item.sourceFingerprint);
    }
  }

  // 2. Auto-detected activities (only insert if not already stored/edited/tombstoned)
  for (const det of params.detectedActivities) {
    if (byId.has(det.id) || (det.sourceFingerprint && seenFingerprints.has(det.sourceFingerprint))) {
      continue;
    }
    byId.set(det.id, det);
    if (det.sourceFingerprint) {
      seenFingerprints.add(det.sourceFingerprint);
    }
  }

  // 3. Demonstration sample activities (unless edited or soft-deleted in storedActivities)
  for (const demo of params.demoActivities) {
    if (byId.has(demo.id) || (demo.sourceFingerprint && seenFingerprints.has(demo.sourceFingerprint))) {
      continue;
    }
    byId.set(demo.id, demo);
  }

  return Array.from(byId.values()).filter((a) => !a.deleted);
}

export function computeActivityBucket(
  activity: ActivityRecord,
  todayIso: string = getLocalTodayIso()
): ActivityBucket {
  if (activity.status === 'completed') {
    return 'completed';
  }
  const targetDate = activity.deadlineIso || activity.scheduledDateIso;
  if (targetDate && targetDate < todayIso) {
    return 'overdue';
  }
  if (activity.scheduledDateIso === todayIso || activity.deadlineIso === todayIso) {
    return 'today';
  }
  return 'upcoming';
}

export function partitionActivitiesByBucket(
  activities: ActivityRecord[],
  todayIso: string = getLocalTodayIso()
): Record<ActivityBucket, ActivityRecord[]> {
  const grouped: Record<ActivityBucket, ActivityRecord[]> = {
    today: [],
    upcoming: [],
    overdue: [],
    completed: [],
  };

  for (const act of activities) {
    if (act.deleted || act.status === 'cancelled') continue;
    grouped[computeActivityBucket(act, todayIso)].push(act);
  }

  const getSortDate = (a: ActivityRecord) => a.deadlineIso || a.scheduledDateIso || '9999-12-31';

  grouped.overdue.sort((a, b) => getSortDate(a).localeCompare(getSortDate(b)));
  grouped.today.sort((a, b) => getSortDate(a).localeCompare(getSortDate(b)));
  grouped.upcoming.sort((a, b) => getSortDate(a).localeCompare(getSortDate(b)));
  grouped.completed.sort((a, b) =>
    (b.completedAt || b.updatedAt).localeCompare(a.completedAt || a.updatedAt)
  );

  return grouped;
}

export function computeActivityReminders(params: {
  activities: ActivityRecord[];
  dismissedKeys?: string[];
  todayIso?: string;
  includeDismissed?: boolean;
}): ActivityReminderRecord[] {
  const todayIso = params.todayIso ?? getLocalTodayIso();
  const dismissedSet = new Set(params.dismissedKeys ?? []);
  const reminders: ActivityReminderRecord[] = [];

  for (const act of params.activities) {
    if (act.deleted || act.status === 'completed' || act.status === 'cancelled') continue;
    const targetDateIso = act.deadlineIso || act.scheduledDateIso;
    if (!targetDateIso || !isValidIsoDate(targetDateIso)) continue;

    const daysRemaining = diffDaysIso(todayIso, targetDateIso);
    let reminderType: ActivityReminderType | null = null;

    if (daysRemaining < 0) {
      reminderType = 'overdue';
    } else if (daysRemaining === 0) {
      const looksLikeDeadline =
        act.deadlineIso === todayIso &&
        (act.scheduledDateIso !== todayIso ||
          /\b(due|return|collect|pickup|last\s*date|deadline)\b/i.test(act.requiredAction));
      reminderType = looksLikeDeadline ? 'due_date' : 'same_day';
    } else if (daysRemaining <= 3) {
      reminderType = 'advance';
    }

    if (!reminderType) continue;

    const dismissKey = `actrem:${act.id}:${reminderType}:${targetDateIso}`;
    if (!params.includeDismissed && dismissedSet.has(dismissKey)) {
      continue;
    }

    reminders.push({
      id: `rem-${act.id}-${reminderType}`,
      activityId: act.id,
      reminderType,
      title: act.title,
      category: act.category,
      serviceProvider: act.serviceProvider,
      requiredAction: act.requiredAction,
      targetDateIso,
      scheduledTimeLabel: act.scheduledTimeLabel,
      daysRemaining,
      dismissKey,
      isDemo: act.isDemo,
    });
  }

  reminders.sort((a, b) => a.daysRemaining - b.daysRemaining);
  return reminders;
}

export function formatActivityDateHuman(
  iso: string | null | undefined,
  todayIso: string = getLocalTodayIso()
): string {
  if (!iso || !isValidIsoDate(iso)) return 'Not specified';
  if (iso === todayIso) return `Today (${formatFinanceDate(iso)})`;
  if (iso === addDaysIso(todayIso, 1)) return `Tomorrow (${formatFinanceDate(iso)})`;
  if (iso === addDaysIso(todayIso, -1)) return `Yesterday (${formatFinanceDate(iso)})`;
  return formatFinanceDate(iso);
}

export interface ActivityVoiceQueryResult {
  matched: boolean;
  answer: string;
  referencedMessageIds: string[];
  safetyNote: string;
}

function summarizeActivityLine(a: ActivityRecord, todayIso: string): string {
  const datePart = formatActivityDateHuman(a.deadlineIso || a.scheduledDateIso, todayIso);
  const timePart = a.scheduledTimeLabel ? ` at ${a.scheduledTimeLabel}` : '';
  return `${a.title} (${a.serviceProvider}) — ${datePart}${timePart}`;
}

export function answerActivityVoiceQuery(params: {
  question: string;
  language: LanguageCode;
  activities: ActivityRecord[];
  todayIso?: string;
}): ActivityVoiceQueryResult {
  const q = params.question.trim().toLowerCase();
  const todayIso = params.todayIso ?? getLocalTodayIso();
  const tomorrowIso = addDaysIso(todayIso, 1);
  const isEn = params.language === 'en';
  const isHi = params.language === 'hi';

  const active = params.activities.filter(
    (a) => !a.deleted && a.status !== 'completed' && a.status !== 'cancelled'
  );

  // 1. Specific query: Laundry
  if (/\b(laundry|dry[\s-]?clean|clothes|kapde|dhobi|लॉन्ड्री|कपड़े)\b/i.test(q)) {
    const laundryItems = params.activities.filter(
      (a) => !a.deleted && a.category === 'Laundry and Dry Cleaning'
    );
    if (laundryItems.length === 0) {
      return {
        matched: true,
        answer: isEn
          ? 'No laundry or dry cleaning activity is currently listed in My Activities.'
          : isHi
            ? 'आपकी My Activities में अभी कोई लॉन्ड्री गतिविधि दर्ज नहीं है।'
            : 'Aapki My Activities mein abhi koi laundry activity nahi hai.',
        referencedMessageIds: [],
        safetyNote: '',
      };
    }
    const item = laundryItems[0];
    const refs = item.sourceMessageId ? [item.sourceMessageId] : [];
    const when = formatActivityDateHuman(item.deadlineIso || item.scheduledDateIso, todayIso);
    const statusText =
      item.status === 'completed'
        ? isEn
          ? 'already marked as completed'
          : isHi
            ? 'पहले ही पूरी हो चुकी है'
            : 'pehle hi complete mark ho chuki hai'
        : item.status === 'ready'
          ? isEn
            ? `ready for collection (${when})`
            : isHi
              ? `लेने के लिए तैयार है (${when})`
              : `lene ke liye ready hai (${when})`
          : isEn
            ? `scheduled for ${when}`
            : isHi
              ? `${when} के लिए निर्धारित है`
              : `${when} ke liye scheduled hai`;

    return {
      matched: true,
      answer: isEn
        ? `Your laundry at ${item.serviceProvider} is ${statusText}. ${item.requiredAction}`
        : isHi
          ? `${item.serviceProvider} में आपकी लॉन्ड्री ${statusText}। ${item.requiredAction}`
          : `${item.serviceProvider} par aapki laundry ${statusText}. ${item.requiredAction}`,
      referencedMessageIds: refs,
      safetyNote: '',
    };
  }

  // 2. Specific query: Overdue activities
  if (/\b(overdue|missed|late|expired|pending\s+past|बकाया|निकली|लेट)\b/i.test(q) &&
      /\b(activit|task|collect|return|laundry|repair|book|parcel|courier|appointment|सर्विस|काम|गतिविधि)\b/i.test(q) ||
      /\bwhich activities are overdue\b/i.test(q) ||
      /\boverdue activities\b/i.test(q)) {
    const overdue = active.filter((a) => computeActivityBucket(a, todayIso) === 'overdue');
    const refs = overdue
      .map((a) => a.sourceMessageId)
      .filter((id): id is string => Boolean(id));
    if (overdue.length === 0) {
      return {
        matched: true,
        answer: isEn
          ? 'Good news! You have no overdue activities right now.'
          : isHi
            ? 'अच्छी खबर! अभी आपकी कोई भी गतिविधि बकाया (overdue) नहीं है।'
            : 'Acchi baat hai! Abhi aapki koi bhi activity overdue nahi hai.',
        referencedMessageIds: [],
        safetyNote: '',
      };
    }
    const summary = overdue.slice(0, 3).map((a) => summarizeActivityLine(a, todayIso)).join('; ');
    return {
      matched: true,
      answer: isEn
        ? `You have ${overdue.length} overdue activit${overdue.length === 1 ? 'y' : 'ies'}: ${summary}.`
        : isHi
          ? `आपकी ${overdue.length} गतिविधियाँ समय से पीछे (overdue) हैं: ${summary}।`
          : `Aapki ${overdue.length} activities overdue hain: ${summary}.`,
      referencedMessageIds: refs,
      safetyNote: '',
    };
  }

  // 3. Tomorrow's activities
  if (
    (/\b(tomorrow|kal|कल)\b/i.test(q) &&
      /\b(activit|task|collect|return|due|schedule|plan|kaam|kya|गतिविधि|काम)\b/i.test(q)) ||
    q.includes('what activities do i have tomorrow')
  ) {
    const tomorrowItems = active.filter(
      (a) => a.scheduledDateIso === tomorrowIso || a.deadlineIso === tomorrowIso
    );
    const refs = tomorrowItems
      .map((a) => a.sourceMessageId)
      .filter((id): id is string => Boolean(id));
    if (tomorrowItems.length === 0) {
      return {
        matched: true,
        answer: isEn
          ? `You have no pending activities scheduled for tomorrow (${formatFinanceDate(tomorrowIso)}).`
          : isHi
            ? `कल (${formatFinanceDate(tomorrowIso)}) के लिए कोई लंबित गतिविधि नहीं है।`
            : `Kal (${formatFinanceDate(tomorrowIso)}) ke liye koi pending activity nahi hai.`,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }
    const listText = tomorrowItems
      .slice(0, 4)
      .map((a) => `${a.title} at ${a.serviceProvider}${a.scheduledTimeLabel ? ` (${a.scheduledTimeLabel})` : ''}`)
      .join(', ');
    return {
      matched: true,
      answer: isEn
        ? `For tomorrow (${formatFinanceDate(tomorrowIso)}), you have ${tomorrowItems.length} activit${tomorrowItems.length === 1 ? 'y' : 'ies'}: ${listText}.`
        : isHi
          ? `कल (${formatFinanceDate(tomorrowIso)}) के लिए आपकी ${tomorrowItems.length} गतिविधियाँ हैं: ${listText}।`
          : `Kal (${formatFinanceDate(tomorrowIso)}) ke liye aapki ${tomorrowItems.length} activities hain: ${listText}.`,
      referencedMessageIds: refs,
      safetyNote: '',
    };
  }

  // 4. Today's collection / Today's activities
  if (
    (/\b(today|aaj|आज)\b/i.test(q) &&
      /\b(collect|pickup|activit|task|return|service|parcel|courier|लिस्ट|गतिविधि|लेना)\b/i.test(
        q
      )) ||
    q.includes('collect today')
  ) {
    const todayItems = active.filter((a) => computeActivityBucket(a, todayIso) === 'today');
    const overdueItems = active.filter((a) => computeActivityBucket(a, todayIso) === 'overdue');
    const combined = [...todayItems, ...overdueItems];
    const refs = combined
      .map((a) => a.sourceMessageId)
      .filter((id): id is string => Boolean(id));

    if (todayItems.length === 0) {
      const nextUpcoming = active
        .filter((a) => computeActivityBucket(a, todayIso) === 'upcoming')
        .slice(0, 2);
      const nextHint =
        nextUpcoming.length > 0
          ? ` Next upcoming: ${nextUpcoming.map((a) => summarizeActivityLine(a, todayIso)).join(', ')}.`
          : '';
      return {
        matched: true,
        answer: isEn
          ? `Nothing is specifically due for collection today.${nextHint}`
          : isHi
            ? `आज के लिए कोई संग्रह या कार्य देय नहीं है।${nextHint}`
            : `Aaj collect karne ke liye koi activity due nahi hai.${nextHint}`,
        referencedMessageIds: refs,
        safetyNote: '',
      };
    }

    const listText = todayItems
      .slice(0, 4)
      .map((a) => `${a.title} from ${a.serviceProvider} (${a.requiredAction})`)
      .join('; ');
    return {
      matched: true,
      answer: isEn
        ? `Today you have ${todayItems.length} activit${todayItems.length === 1 ? 'y' : 'ies'}: ${listText}`
        : isHi
          ? `आज आपकी ${todayItems.length} गतिविधि है: ${listText}`
          : `Aaj aapki ${todayItems.length} activity hai: ${listText}`,
      referencedMessageIds: refs,
      safetyNote: '',
    };
  }

  // 5. General My Activities / Repair / Vehicle Servicing / Courier / Library Book Return
  if (
    /\b(my\s+activities|all\s+activities|laptop\s*repair|city\s*electronics|vehicle\s*servic|library\s*book|courier\s*collection|bluedart|salon|document\s*collection)\b/i.test(
      q
    )
  ) {
    const specificMatches = active.filter((a) => {
      const hay = `${a.title} ${a.category} ${a.serviceProvider} ${a.requiredAction}`.toLowerCase();
      if (q.includes('laptop') || q.includes('repair')) return hay.includes('repair') || hay.includes('laptop');
      if (q.includes('vehicle') || q.includes('car') || q.includes('bike')) return a.category === 'Vehicle Servicing';
      if (q.includes('library') || q.includes('book')) return a.category === 'Library and Book Returns';
      if (q.includes('courier') || q.includes('parcel')) return a.category === 'Courier and Parcel Collection';
      if (q.includes('salon')) return a.category === 'Salon and Personal Services';
      if (q.includes('document')) return a.category === 'Document Collection';
      return true;
    });

    const targetList = specificMatches.length > 0 ? specificMatches : active;
    if (targetList.length === 0) {
      return {
        matched: true,
        answer: isEn
          ? 'You have no pending activities right now.'
          : isHi
            ? 'अभी आपकी कोई लंबित गतिविधि नहीं है।'
            : 'Abhi aapki koi pending activity nahi hai.',
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const summary = targetList.slice(0, 4).map((a) => summarizeActivityLine(a, todayIso)).join('; ');
    const refs = targetList
      .map((a) => a.sourceMessageId)
      .filter((id): id is string => Boolean(id));

    return {
      matched: true,
      answer: isEn
        ? `Here ${targetList.length === 1 ? 'is your activity' : `are ${targetList.length} upcoming/active activities`}: ${summary}.`
        : isHi
          ? `आपकी ${targetList.length} सक्रिय गतिविधियाँ: ${summary}।`
          : `Aapki ${targetList.length} active activities hain: ${summary}.`,
      referencedMessageIds: refs,
      safetyNote: '',
    };
  }

  return { matched: false, answer: '', referencedMessageIds: [], safetyNote: '' };
}
