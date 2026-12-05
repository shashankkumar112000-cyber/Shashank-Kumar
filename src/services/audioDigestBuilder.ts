import type {
  ActivityRecord,
  AudioDigestBucket,
  AudioDigestItem,
  AudioDigestPreferences,
  AutoPayMandate,
  ConversationSession,
  CustomTracker,
  DeadlineTask,
  FinanceReminderRecord,
  GmailEmailItem,
  HomeFeatureId,
  LanguageCode,
  MessageWatchAlert,
  MessageWatchEvent,
  MobileRechargeRecord,
  NewsletterItem,
  OfferBoxItem,
  SmartExpenseTrackingState,
  SmsConnectionMode,
  VaaniMessage,
} from '../types/vaani';
import { getUiCopy } from '../data/demoData';
import { evaluateCustomTracker } from './customTrackerMatcher';
import { extractPaymentTransactions, summarizeTransactions } from './moneyParser';
import { getOfferExpiryStatus } from './offerExtractor';
import { formatFinanceDate, formatFinanceInr } from './autopayRechargeParser';
import { computeActivityBucket, formatActivityDateHuman } from './activityEngine';

const BUCKET_ORDER: Record<AudioDigestBucket, number> = {
  urgent_updates: 1,
  deadlines: 2,
  messages: 3,
  financial: 4,
  offers_family: 5,
  newsletters: 6,
  empty_notice: 7,
};

function isHindiVariant(language: LanguageCode): boolean {
  return language === 'hi';
}

function isEnglishVariant(language: LanguageCode): boolean {
  return language === 'en';
}

function formatInrPlain(amount: number): string {
  return Math.round(amount).toLocaleString('en-IN');
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, 'and')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeTextForNaturalSpeech(
  rawText: string,
  language: LanguageCode
): string {
  const rupeeWord = isEnglishVariant(language) ? 'rupees ' : 'rupaye ';
  let text = rawText
    .replace(/₹\s*/g, rupeeWord)
    .replace(/\bRs\.?\s*/gi, rupeeWord)
    .replace(/\bINR\s*/gi, rupeeWord)
    .replace(/\be-?KYC\b/gi, 'e K Y C')
    .replace(/\bOPD\b/g, 'O P D')
    .replace(/\bUPI\b/g, 'U P I')
    .replace(/\bDBT\b/g, 'D B T')
    .replace(/\ba\/c\b/gi, 'account')
    .replace(/\bhrs?\b/gi, 'hours');

  // Spell out train/flight/PNR/reference numbers digit-by-digit for clearer listening
  text = text.replace(
    /\b(Train|Flight|PNR|Ref|Reference|Token|Order|Policy|ID|No\.?)\s*(?:#|:|-)?\s*([A-Z]{0,3}-?\d{3,8})\b/gi,
    (_full, prefix: string, code: string) => {
      const spacedDigits = code.replace(/(\d)/g, '$1 ').replace(/-/g, ' ').trim();
      return `${prefix} ${spacedDigits}`;
    }
  );

  // Mask any 4-digit OTP patterns just in case raw text contains them
  text = text.replace(
    /\b(OTP|PIN|MPIN|CVV)\s*(?:is|:)?\s*\d{4,6}\b/gi,
    '$1 hidden for your privacy'
  );

  return text.replace(/\s+/g, ' ').trim();
}

export function splitSpeechIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const rawParts = cleaned
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawParts.length <= 1 && cleaned.length > 220) {
    // Fallback split on commas/semicolons for very long unpunctuated blocks
    return cleaned
      .split(/(?<=[,;])\s+/)
      .reduce<string[]>((acc, chunk) => {
        const last = acc[acc.length - 1];
        if (last && last.length + chunk.length < 180) {
          acc[acc.length - 1] = `${last} ${chunk}`;
        } else {
          acc.push(chunk);
        }
        return acc;
      }, [])
      .filter(Boolean);
  }

  return rawParts.length > 0 ? rawParts : [cleaned];
}

function getMessageSpokenBody(msg: VaaniMessage, language: LanguageCode): string {
  if (isHindiVariant(language)) {
    return msg.simpleExplanation.hi || msg.simpleExplanation.hinglish || msg.title;
  }
  if (isEnglishVariant(language)) {
    return msg.simpleExplanation.en || msg.simpleExplanation.hinglish || msg.title;
  }
  return msg.simpleExplanation.hinglish || msg.simpleExplanation.en || msg.title;
}

function getTransitionLeadIn(params: {
  isFirst: boolean;
  prevBucket: AudioDigestBucket | null;
  prevFeatureId: HomeFeatureId | null;
  item: AudioDigestItem;
  language: LanguageCode;
}): string {
  const { isFirst, prevBucket, prevFeatureId, item, language } = params;
  const hi = isHindiVariant(language);
  const en = isEnglishVariant(language);

  if (item.bucket === 'empty_notice') {
    return '';
  }

  const bucketChanged = prevBucket !== item.bucket;
  const featureChanged = prevFeatureId !== item.featureId;

  if (isFirst) {
    switch (item.bucket) {
      case 'urgent_updates':
        return hi
          ? 'सबसे पहले, एक ज़रूरी अपडेट।'
          : en
            ? 'First, an important update.'
            : 'Sabse pehle, ek zaroori update.';
      case 'deadlines':
        return hi
          ? 'सबसे पहले, आपकी आने वाली आख़िरी तारीख़।'
          : en
            ? 'First, let us check your upcoming deadline.'
            : 'Sabse pehle, aapki aakhri tareekh ke baare mein.';
      case 'financial':
        return hi
          ? 'सबसे पहले, आपके पैसे का हिसाब।'
          : en
            ? 'First, let us look at your financial updates.'
            : 'Sabse pehle, aapke paise ka hisaab.';
      case 'newsletters':
        return hi
          ? 'सबसे पहले, आपका न्यूज़लेटर अपडेट।'
          : en
            ? 'First, here is your newsletter digest.'
            : 'Sabse pehle, aapka newsletter update.';
      case 'offers_family':
        return hi
          ? `सबसे पहले, ${item.sourceLabel} से जानकारी।`
          : en
            ? `First, from ${item.sourceLabel}.`
            : `Sabse pehle, ${item.sourceLabel} se jaankari.`;
      default:
        return hi
          ? `सबसे पहले, ${item.sourceLabel} से।`
          : en
            ? `First, from ${item.sourceLabel}.`
            : `Sabse pehle, ${item.sourceLabel} se.`;
    }
  }

  if (bucketChanged || featureChanged) {
    switch (item.bucket) {
      case 'urgent_updates':
        return hi
          ? 'अगला ज़रूरी अपडेट।'
          : en
            ? 'Next, another important update.'
            : 'Agla zaroori update.';
      case 'deadlines':
        return hi
          ? 'अब आपकी आख़िरी तारीख़ों की जानकारी।'
          : en
            ? 'Next, let us review your upcoming deadlines.'
            : 'Ab aapki aakhri tareekhon ke baare mein jaankari.';
      case 'financial':
        return hi
          ? 'अब आपके पैसे का हिसाब देखते हैं।'
          : en
            ? 'Now, let us look at your financial updates.'
            : 'Ab aapke paise ka hisaab dekhte hain.';
      case 'newsletters':
        return hi
          ? 'अब आपके न्यूज़लेटर से मुख्य समाचार।'
          : en
            ? 'Next, from your Newsletter section.'
            : 'Ab aapke Newsletter Padhein section se.';
      case 'offers_family':
        return hi
          ? `अब ${item.sourceLabel} से।`
          : en
            ? `Next, from ${item.sourceLabel}.`
            : `Ab ${item.sourceLabel} se.`;
      default:
        return hi
          ? `अब ${item.sourceLabel} से।`
          : en
            ? `Next, from ${item.sourceLabel}.`
            : `Ab ${item.sourceLabel} se.`;
    }
  }

  return hi ? 'अगला संदेश।' : en ? 'Next.' : 'Agla message.';
}

export interface BuildAudioDigestParams {
  preferences: AudioDigestPreferences;
  playedIds: string[];
  language: LanguageCode;
  messages: VaaniMessage[];
  deadlines: DeadlineTask[];
  conversations: ConversationSession[];
  customTrackers: CustomTracker[];
  watchAlerts: MessageWatchAlert[];
  watchEvents: MessageWatchEvent[];
  newsletters: NewsletterItem[];
  offers: OfferBoxItem[];
  smsMode: SmsConnectionMode;
  smartExpenseState: SmartExpenseTrackingState;
  autoPayMandates?: AutoPayMandate[];
  mobileRecharges?: MobileRechargeRecord[];
  financeReminders?: FinanceReminderRecord[];
  gmailEmails?: GmailEmailItem[];
  activities?: ActivityRecord[];
  overrideListeningMode?: 'new_only' | 'all';
}

export interface BuiltAudioDigest {
  items: AudioDigestItem[];
  totalBeforeHistoryFilter: number;
  skippedPlayedCount: number;
}

export function buildPersonalisedAudioDigest(
  params: BuildAudioDigestParams
): BuiltAudioDigest {
  const {
    preferences,
    playedIds,
    language,
    messages,
    deadlines,
    conversations,
    customTrackers,
    watchAlerts,
    watchEvents,
    newsletters,
    offers,
    smsMode,
    smartExpenseState,
    autoPayMandates = [],
    mobileRecharges = [],
    financeReminders = [],
    gmailEmails = [],
    activities = [],
    overrideListeningMode,
  } = params;

  const copy = getUiCopy(language);
  const hi = isHindiVariant(language);
  const en = isEnglishVariant(language);
  const effectiveMode = overrideListeningMode ?? preferences.listeningMode;
  const selectedIds = Array.from(new Set(preferences.selectedFeatureIds));

  const rawItems: Array<AudioDigestItem & { sortWeight: number }> = [];
  const emptySectionNotices: Array<{ featureId: HomeFeatureId; label: string }> = [];

  const getSectionLabel = (featureId: HomeFeatureId): string => {
    switch (featureId) {
      case 'messages':
        return copy.myMessages;
      case 'gmail':
        return 'Gmail';
      case 'ask_anything':
        return copy.askAnything;
      case 'updates':
        return copy.importantUpdates;
      case 'deadlines':
        return copy.deadlines;
      case 'money_summary':
        return copy.moneySummary;
      case 'newsletter_reader':
        return 'Newsletter Padhein';
      case 'offerbox':
        return 'OfferBox';
      case 'custom_space':
        return copy.customSpace;
      case 'message_watch':
        return copy.messageWatch;
      case 'family_connect':
        return 'Family Connect';
      case 'khaas_pal':
        return 'Khaas Pal';
      case 'my_activities':
        return 'My Activities';
      default:
        if (featureId.startsWith('custom:')) {
          const id = featureId.slice('custom:'.length);
          return customTrackers.find((t) => t.id === id)?.name ?? 'Custom Section';
        }
        return 'VaaniSetu';
    }
  };

  // Precompute transactions once for Money Summary and Custom Trackers
  const smsTransactions = extractPaymentTransactions(messages, smsMode);
  const smartNotifTransactions = smartExpenseState.transactions.filter(
    (t) => t.direction !== 'unknown' && t.amount !== null
  );

  // 1. Zaroori Updates (Important & Urgent messages + triggered Watch arrivals)
  if (selectedIds.includes('updates')) {
    const urgentMsgs = messages.filter(
      (m) => m.importance === 'urgent' || m.importance === 'important'
    );
    if (urgentMsgs.length === 0) {
      emptySectionNotices.push({
        featureId: 'updates',
        label: copy.importantUpdates,
      });
    } else {
      urgentMsgs.forEach((msg, idx) => {
        const body = getMessageSpokenBody(msg, language);
        const isLong = !msg.hasSensitiveOtpOrPin && msg.originalText.length > 260;
        const summaryNote = isLong
          ? hi
            ? ' यह संदेश लंबा है, इसलिए मुख्य सारांश पढ़ रहे हैं। पूरा पढ़ने के लिए Read Full दबाएं।'
            : en
              ? ' Here is the summary of this longer message. Tap Read Full to hear the complete text.'
              : ' Yeh message lamba hai, isliye short summary suna rahe hain. Poora sunne ke liye Read Full dabayein.'
          : '';

        rawItems.push({
          id: `msg:${msg.id}`,
          dedupKey: `msg:${msg.id}`,
          featureId: 'updates',
          featureTitle: copy.importantUpdates,
          bucket: 'urgent_updates',
          sortWeight: (msg.importance === 'urgent' ? 0 : 10) + idx,
          title: msg.title,
          sourceLabel: copy.importantUpdates,
          summarySpeechText: `${msg.title}, from ${msg.sender}. ${body}${summaryNote}`,
          fullSpeechText: isLong ? msg.originalText : undefined,
          hasFullContent: isLong,
          isUrgentOrUnread: true,
          navigateTarget: { screen: 'message-detail', messageId: msg.id },
        });
      });
    }
  }

  // 2. Intezaar Wale Messages (Message Watch)
  if (selectedIds.includes('message_watch')) {
    const activeWatchAlerts = watchAlerts.filter((a) => a.status === 'active');
    const recentWatchEvents = watchEvents.filter((e) => !e.dismissed);

    if (recentWatchEvents.length === 0 && activeWatchAlerts.length === 0) {
      emptySectionNotices.push({
        featureId: 'message_watch',
        label: copy.messageWatch,
      });
    } else {
      recentWatchEvents.forEach((ev, idx) => {
        rawItems.push({
          id: `watch-ev:${ev.id}`,
          dedupKey: `msg:${ev.messageId}`,
          featureId: 'message_watch',
          featureTitle: copy.messageWatch,
          bucket: 'urgent_updates',
          sortWeight: 5 + idx,
          title: `${ev.alertName}: ${ev.messageTitle}`,
          sourceLabel: copy.messageWatch,
          summarySpeechText: hi
            ? `आपके इंतज़ार वाले संदेश "${ev.alertName}" की सूचना: ${ev.sender} से "${ev.messageTitle}" आ गया है।`
            : en
              ? `Message Watch alert "${ev.alertName}" arrived from ${ev.sender}: ${ev.messageTitle}.`
              : `Aapke intezaar wale message "${ev.alertName}" ka update: ${ev.sender} se "${ev.messageTitle}" aa gaya hai.`,
          hasFullContent: false,
          isUrgentOrUnread: true,
          navigateTarget: { screen: 'message-detail', messageId: ev.messageId },
        });
      });

      if (activeWatchAlerts.length > 0) {
        const names = activeWatchAlerts.map((a) => `${a.alertName} (${a.sender})`).join(', ');
        rawItems.push({
          id: `watch-active:${activeWatchAlerts.map((a) => a.id).join(',')}`,
          dedupKey: 'watch-active-summary',
          featureId: 'message_watch',
          featureTitle: copy.messageWatch,
          bucket: 'messages',
          sortWeight: 80,
          title: `${activeWatchAlerts.length} Watched Messages Active`,
          sourceLabel: copy.messageWatch,
          summarySpeechText: hi
            ? `अभी ${activeWatchAlerts.length} संदेशों की निगरानी जारी है: ${names}।`
            : en
              ? `VaaniSetu is actively watching for ${activeWatchAlerts.length} expected messages: ${names}.`
              : `VaaniSetu abhi ${activeWatchAlerts.length} messages par nazar rakhe hue hai: ${names}.`,
          hasFullContent: false,
          isUrgentOrUnread: false,
          navigateTarget: { screen: 'message-watch' },
        });
      }
    }
  }

  // 3. Aakhri Tareekh (Deadlines)
  if (selectedIds.includes('deadlines')) {
    const pendingDeadlines = deadlines
      .filter((d) => !d.completed)
      .sort((a, b) => {
        const order = { overdue: 0, due_today: 1, upcoming: 2 };
        return order[a.dueCategory] - order[b.dueCategory];
      });

    if (pendingDeadlines.length === 0) {
      emptySectionNotices.push({
        featureId: 'deadlines',
        label: copy.deadlines,
      });
    } else {
      pendingDeadlines.forEach((dl, idx) => {
        const title = hi ? dl.titleHi : dl.title;
        const action = hi ? dl.actionSummaryHi : dl.actionSummary;
        const dueStatusWord =
          dl.dueCategory === 'overdue'
            ? hi
              ? 'समय निकल चुका है'
              : en
                ? 'Overdue'
                : 'Time nikal chuka hai'
            : dl.dueCategory === 'due_today'
              ? hi
                ? 'आज आख़िरी दिन है'
                : en
                  ? 'Due today'
                  : 'Aaj aakhri din hai'
              : hi
                ? 'आने वाली तारीख़'
                : en
                  ? 'Upcoming'
                  : 'Aane wali tareekh';
        const amtText = dl.amountLabel ? ` Amount: ${dl.amountLabel}.` : '';

        rawItems.push({
          id: `dl:${dl.id}`,
          dedupKey: `dl:${dl.id}`,
          featureId: 'deadlines',
          featureTitle: copy.deadlines,
          bucket: 'deadlines',
          sortWeight: idx,
          title: dl.title,
          sourceLabel: copy.deadlines,
          summarySpeechText: `${dueStatusWord}: ${title}. ${dl.deadlineLabel}.${amtText} ${action}`,
          hasFullContent: false,
          isUrgentOrUnread: dl.dueCategory !== 'upcoming',
          navigateTarget: { screen: 'deadlines' },
        });
      });
    }
  }

  // 3b. My Activities
  if (selectedIds.includes('my_activities')) {
    const activeActivities = activities.filter(
      (a) => !a.deleted && a.status !== 'completed' && a.status !== 'cancelled'
    );
    if (activeActivities.length === 0) {
      emptySectionNotices.push({
        featureId: 'my_activities',
        label: 'My Activities',
      });
    } else {
      const ranked = [...activeActivities]
        .sort((a, b) => {
          const order = { overdue: 0, today: 1, upcoming: 2, completed: 3 };
          return order[computeActivityBucket(a)] - order[computeActivityBucket(b)];
        })
        .slice(0, 6);
      ranked.forEach((act, idx) => {
        const bucket = computeActivityBucket(act);
        const dateText = formatActivityDateHuman(act.deadlineIso || act.scheduledDateIso);
        const timeText = act.scheduledTimeLabel ? ` at ${act.scheduledTimeLabel}` : '';
        const prefix =
          bucket === 'overdue'
            ? hi
              ? 'बकाया गतिविधि'
              : en
                ? 'Overdue activity'
                : 'Overdue activity'
            : bucket === 'today'
              ? hi
                ? 'आज की गतिविधि'
                : en
                  ? 'Today'
                  : 'Aaj ki activity'
              : hi
                ? 'आगामी गतिविधि'
                : en
                  ? 'Upcoming activity'
                  : 'Aane wali activity';
        rawItems.push({
          id: `act:${act.id}`,
          dedupKey: `act:${act.id}`,
          featureId: 'my_activities',
          featureTitle: 'My Activities',
          bucket: 'deadlines',
          sortWeight: 20 + idx,
          title: act.title,
          sourceLabel: 'My Activities',
          summarySpeechText: `${prefix}: ${act.title}, ${act.serviceProvider}. ${dateText}${timeText}. ${act.requiredAction}`,
          hasFullContent: false,
          isUrgentOrUnread: bucket !== 'upcoming',
          navigateTarget: { screen: 'my-activities' },
        });
      });
    }
  }

  // 4. Mere Messages
  if (selectedIds.includes('messages')) {
    if (messages.length === 0) {
      emptySectionNotices.push({
        featureId: 'messages',
        label: copy.myMessages,
      });
    } else {
      messages.forEach((msg, idx) => {
        const isHigh = msg.importance === 'urgent' || msg.importance === 'important';
        const body = getMessageSpokenBody(msg, language);
        const isLong = !msg.hasSensitiveOtpOrPin && msg.originalText.length > 260;
        const summaryNote = isLong
          ? hi
            ? ' यह संदेश लंबा है, इसलिए मुख्य सारांश पढ़ रहे हैं। पूरा पढ़ने के लिए Read Full दबाएं।'
            : en
              ? ' This is a longer message, so here is a summary first. Tap Read Full to hear the complete text.'
              : ' Yeh message lamba hai, isliye short summary suna rahe hain. Poora sunne ke liye Read Full dabayein.'
          : '';

        rawItems.push({
          id: `msg:${msg.id}`,
          dedupKey: `msg:${msg.id}`,
          featureId: 'messages',
          featureTitle: copy.myMessages,
          bucket: isHigh ? 'urgent_updates' : 'messages',
          sortWeight: isHigh ? 25 + idx : 10 + idx,
          title: msg.title,
          sourceLabel: copy.myMessages,
          summarySpeechText: `${msg.title}, from ${msg.sender}. ${body}${summaryNote}`,
          fullSpeechText: isLong ? msg.originalText : undefined,
          hasFullContent: isLong,
          isUrgentOrUnread: Boolean(msg.unread) || isHigh,
          navigateTarget: { screen: 'message-detail', messageId: msg.id },
        });
      });
    }
  }

  // 4b. Gmail (Top recent inbox emails)
  if (selectedIds.includes('gmail')) {
    const recentEmails = [...gmailEmails]
      .sort((a, b) => b.receivedAtMs - a.receivedAtMs)
      .slice(0, 5);
    if (recentEmails.length === 0) {
      emptySectionNotices.push({
        featureId: 'gmail',
        label: 'Gmail',
      });
    } else {
      recentEmails.forEach((em, idx) => {
        rawItems.push({
          id: `gm:${em.id}`,
          dedupKey: `gm:${em.id}`,
          featureId: 'gmail',
          featureTitle: 'Gmail',
          bucket: em.isUnread ? 'urgent_updates' : 'messages',
          sortWeight: 30 + idx,
          title: em.subject,
          sourceLabel: 'Gmail',
          summarySpeechText: `Email from ${em.senderName}. Subject: ${em.subject}. ${em.snippet}`,
          fullSpeechText: em.textBody || em.snippet,
          hasFullContent: Boolean(em.textBody && em.textBody.length > em.snippet.length + 60),
          isUrgentOrUnread: em.isUnread,
          navigateTarget: { screen: 'gmail' },
        });
      });
    }
  }

  // 5. Kuch Bhi Poochhein (Ask Anything recent insights)
  if (selectedIds.includes('ask_anything')) {
    const userConvs = conversations.filter((c) => !c.isDemo && c.turns.length > 0);
    const targetConv = userConvs[0] ?? conversations[0];
    if (!targetConv || targetConv.turns.length === 0) {
      emptySectionNotices.push({
        featureId: 'ask_anything',
        label: copy.askAnything,
      });
    } else {
      const lastAssistantTurn = [...targetConv.turns]
        .reverse()
        .find((t) => t.role === 'assistant');
      if (lastAssistantTurn) {
        rawItems.push({
          id: `ask:${targetConv.id}:${lastAssistantTurn.id}`,
          dedupKey: `ask:${targetConv.id}:${lastAssistantTurn.id}`,
          featureId: 'ask_anything',
          featureTitle: copy.askAnything,
          bucket: 'messages',
          sortWeight: 55,
          title: targetConv.title,
          sourceLabel: copy.askAnything,
          summarySpeechText: hi
            ? `आपकी हाल की बातचीत "${targetConv.title}" से: ${lastAssistantTurn.text}`
            : en
              ? `From your recent question "${targetConv.title}": ${lastAssistantTurn.text}`
              : `Aapke haal ke sawaal "${targetConv.title}" ka jawaab: ${lastAssistantTurn.text}`,
          hasFullContent: false,
          isUrgentOrUnread: !targetConv.isDemo,
          navigateTarget: { screen: 'conversation-detail', conversationId: targetConv.id },
        });
      }
    }
  }

  // 6. Custom Sections (individual custom:<id> and/or general custom_space)
  const selectedCustomTrackerIds = selectedIds
    .filter((id) => id.startsWith('custom:'))
    .map((id) => id.slice('custom:'.length));

  const trackersToInclude: Array<{ tracker: CustomTracker; featureId: HomeFeatureId }> = [];
  selectedCustomTrackerIds.forEach((tid) => {
    const t = customTrackers.find((ct) => ct.id === tid);
    if (t) trackersToInclude.push({ tracker: t, featureId: `custom:${t.id}` });
  });
  if (selectedIds.includes('custom_space')) {
    if (customTrackers.length === 0) {
      emptySectionNotices.push({
        featureId: 'custom_space',
        label: copy.customSpace,
      });
    } else {
      customTrackers.forEach((t) => {
        if (!selectedCustomTrackerIds.includes(t.id)) {
          trackersToInclude.push({ tracker: t, featureId: 'custom_space' });
        }
      });
    }
  }

  trackersToInclude.forEach(({ tracker, featureId }, tIdx) => {
    const evaluation = evaluateCustomTracker(
      tracker,
      messages,
      deadlines,
      smsTransactions,
      language
    );
    if (evaluation.totalCount === 0) {
      emptySectionNotices.push({
        featureId,
        label: tracker.name,
      });
    } else {
      rawItems.push({
        id: `custom-summary:${tracker.id}:${evaluation.totalCount}`,
        dedupKey: `custom-summary:${tracker.id}`,
        featureId,
        featureTitle: tracker.name,
        bucket: 'messages',
        sortWeight: 65 + tIdx,
        title: tracker.name,
        sourceLabel: tracker.name,
        summarySpeechText: evaluation.summaryText,
        hasFullContent: false,
        isUrgentOrUnread: true,
        navigateTarget: { screen: 'custom-space', trackerId: tracker.id },
      });
    }
  });

  // 7. Paisa Ka Hisaab (Financial Updates — clearly distinguishing received vs spent)
  if (selectedIds.includes('money_summary')) {
    const summary = summarizeTransactions(smsTransactions);
    const smartReceived = smartNotifTransactions
      .filter((t) => t.direction === 'received')
      .reduce((acc, t) => acc + (t.amount ?? 0), 0);
    const smartSpent = smartNotifTransactions
      .filter((t) => t.direction === 'spent')
      .reduce((acc, t) => acc + (t.amount ?? 0), 0);

    const combinedReceived = summary.totalReceived + smartReceived;
    const combinedSpent = summary.totalSpent + smartSpent;
    const totalTxCount = smsTransactions.length + smartNotifTransactions.length;

    const activeAutoPayCount = autoPayMandates.filter((m) => m.mandateStatus === 'active').length;
    const nextAutoPayReminder = financeReminders.find((r) => r.reminderType === 'autopay');
    const nextRechargeReminder = financeReminders.find((r) => r.reminderType === 'recharge');

    if (totalTxCount === 0 && activeAutoPayCount === 0 && mobileRecharges.length === 0) {
      emptySectionNotices.push({
        featureId: 'money_summary',
        label: copy.moneySummary,
      });
    } else {
      const latestReceived = smsTransactions.find((t) => t.direction === 'received');
      const latestSpent = smsTransactions.find((t) => t.direction === 'spent');

      let moneySpeech = '';
      if (totalTxCount > 0) {
        if (hi) {
          moneySpeech = `आपके खाते में कुल ${formatInrPlain(combinedReceived)} रुपये प्राप्त हुए हैं, और कुल ${formatInrPlain(combinedSpent)} रुपये खर्च हुए हैं।`;
          if (latestReceived) {
            moneySpeech += ` हाल की आमदनी: ${latestReceived.counterparty} से ${formatInrPlain(latestReceived.amount)} रुपये।`;
          }
          if (latestSpent) {
            moneySpeech += ` हाल का खर्च: ${latestSpent.counterparty} को ${formatInrPlain(latestSpent.amount)} रुपये।`;
          }
        } else if (en) {
          moneySpeech = `Total money received is ₹${formatInrPlain(combinedReceived)} across ${summary.receivedCount + smartNotifTransactions.filter((t) => t.direction === 'received').length} credits, and total money spent is ₹${formatInrPlain(combinedSpent)} across ${summary.spentCount + smartNotifTransactions.filter((t) => t.direction === 'spent').length} debits.`;
          if (latestReceived) {
            moneySpeech += ` Latest money received: ₹${formatInrPlain(latestReceived.amount)} from ${latestReceived.counterparty}.`;
          }
          if (latestSpent) {
            moneySpeech += ` Latest money spent: ₹${formatInrPlain(latestSpent.amount)} paid to ${latestSpent.counterparty}.`;
          }
        } else {
          moneySpeech = `Aapke khate mein kul ₹${formatInrPlain(combinedReceived)} aaye hain, aur kul ₹${formatInrPlain(combinedSpent)} kharch hue hain.`;
          if (latestReceived) {
            moneySpeech += ` Sabse haal mein ₹${formatInrPlain(latestReceived.amount)} ${latestReceived.counterparty} se aaye.`;
          }
          if (latestSpent) {
            moneySpeech += ` Aur ₹${formatInrPlain(latestSpent.amount)} ${latestSpent.counterparty} ko kharch hue.`;
          }
        }
      }

      if (nextAutoPayReminder) {
        const amt =
          nextAutoPayReminder.amount !== null
            ? formatFinanceInr(nextAutoPayReminder.amount)
            : nextAutoPayReminder.mandateLimit !== null &&
                nextAutoPayReminder.mandateLimit !== undefined
              ? `up to ${formatFinanceInr(nextAutoPayReminder.mandateLimit)}`
              : '';
        moneySpeech += hi
          ? ` आगामी ऑटो-पे अलर्ट: ${nextAutoPayReminder.serviceOrOperator} (${amt}) ${formatFinanceDate(nextAutoPayReminder.targetDate)} को।`
          : en
            ? ` Upcoming AutoPay reminder: ${nextAutoPayReminder.serviceOrOperator}${amt ? ` (${amt})` : ''} on ${formatFinanceDate(nextAutoPayReminder.targetDate)}.`
            : ` Aane wala AutoPay reminder: ${nextAutoPayReminder.serviceOrOperator}${amt ? ` (${amt})` : ''} ${formatFinanceDate(nextAutoPayReminder.targetDate)} ko.`;
      }

      if (nextRechargeReminder) {
        moneySpeech += hi
          ? ` मोबाइल रिचार्ज अलर्ट: आपका ${nextRechargeReminder.serviceOrOperator} प्लान ${formatFinanceDate(nextRechargeReminder.targetDate)} को समाप्त होगा।`
          : en
            ? ` Mobile recharge reminder: your ${nextRechargeReminder.serviceOrOperator} plan expires on ${formatFinanceDate(nextRechargeReminder.targetDate)}.`
            : ` Mobile recharge alert: aapka ${nextRechargeReminder.serviceOrOperator} plan ${formatFinanceDate(nextRechargeReminder.targetDate)} ko expire hoga.`;
      }

      rawItems.push({
        id: `money:summary:${Math.round(combinedReceived)}:${Math.round(combinedSpent)}:${activeAutoPayCount}`,
        dedupKey: 'money:summary',
        featureId: 'money_summary',
        featureTitle: copy.moneySummary,
        bucket: 'financial',
        sortWeight: 1,
        title: `Received ₹${formatInrPlain(combinedReceived)} · Spent ₹${formatInrPlain(combinedSpent)}`,
        sourceLabel: copy.moneySummary,
        summarySpeechText: moneySpeech.trim(),
        hasFullContent: false,
        isUrgentOrUnread: true,
        navigateTarget: { screen: 'money-summary' },
      });
    }
  }

  // 8. OfferBox (Non-expired discounts & deals)
  if (selectedIds.includes('offerbox')) {
    const activeOffers = offers
      .filter((o) => getOfferExpiryStatus(o) !== 'expired')
      .slice(0, 4);
    if (activeOffers.length === 0) {
      emptySectionNotices.push({
        featureId: 'offerbox',
        label: 'OfferBox',
      });
    } else {
      activeOffers.forEach((offer, idx) => {
        const expiryNote = offer.expiryDateLabel ? ` Valid till ${offer.expiryDateLabel}.` : '';
        rawItems.push({
          id: `offer:${offer.id}`,
          dedupKey: `offer:${offer.id}`,
          featureId: 'offerbox',
          featureTitle: 'OfferBox',
          bucket: 'offers_family',
          sortWeight: idx,
          title: `${offer.brandName}: ${offer.discountLabel}`,
          sourceLabel: 'OfferBox',
          summarySpeechText: hi
            ? `${offer.brandName} पर ऑफ़र: ${offer.discountLabel}। ${offer.shortDescription}${expiryNote}`
            : en
              ? `Offer from ${offer.brandName}: ${offer.discountLabel}. ${offer.headline}. ${offer.shortDescription}${expiryNote}`
              : `${offer.brandName} ka offer: ${offer.discountLabel}. ${offer.headline}. ${offer.shortDescription}${expiryNote}`,
          fullSpeechText: offer.fullDescription,
          hasFullContent: offer.fullDescription.length > offer.shortDescription.length + 60,
          isUrgentOrUnread: false,
          navigateTarget: { screen: 'offerbox-detail', offerId: offer.id },
        });
      });
    }
  }

  // 9. Family Connect
  if (selectedIds.includes('family_connect')) {
    emptySectionNotices.push({
      featureId: 'family_connect',
      label: 'Family Connect',
    });
  }

  // 10. Newsletter Padhein (Top recent newsletters, summarized with Read Full option)
  if (selectedIds.includes('newsletter_reader')) {
    const recentNewsletters = [...newsletters]
      .sort((a, b) => Date.parse(b.receivedAtIso) - Date.parse(a.receivedAtIso))
      .slice(0, 4);

    if (recentNewsletters.length === 0) {
      emptySectionNotices.push({
        featureId: 'newsletter_reader',
        label: 'Newsletter Padhein',
      });
    } else {
      recentNewsletters.forEach((nl, idx) => {
        const plainFull = nl.textBody?.trim()
          ? nl.textBody.trim()
          : nl.htmlBody
            ? stripHtmlTags(nl.htmlBody)
            : nl.snippet;
        const hasFull = plainFull.length > nl.snippet.length + 40;
        const summaryPrompt = hasFull
          ? hi
            ? ' पूरा न्यूज़लेटर सुनने के लिए Read Full दबाएं।'
            : en
              ? ' Tap Read Full if you want to hear the complete newsletter.'
              : ' Poora newsletter sunne ke liye Read Full dabayein.'
          : '';

        rawItems.push({
          id: `nl:${nl.id}`,
          dedupKey: `nl:${nl.id}`,
          featureId: 'newsletter_reader',
          featureTitle: 'Newsletter Padhein',
          bucket: 'newsletters',
          sortWeight: idx,
          title: nl.subject,
          sourceLabel: 'Newsletter Padhein',
          summarySpeechText: `${nl.senderName}: ${nl.subject}. ${nl.snippet}${summaryPrompt}`,
          fullSpeechText: hasFull ? `${nl.subject}. ${plainFull}` : undefined,
          hasFullContent: hasFull,
          isUrgentOrUnread: false,
          navigateTarget: { screen: 'newsletter-detail', newsletterId: nl.id },
        });
      });
    }
  }

  // Sort by intelligent logical reading order
  rawItems.sort((a, b) => {
    const tierDiff = BUCKET_ORDER[a.bucket] - BUCKET_ORDER[b.bucket];
    if (tierDiff !== 0) return tierDiff;
    return a.sortWeight - b.sortWeight;
  });

  // Deduplicate across features within the same listening session (keep highest-priority occurrence)
  const seenDedupKeys = new Set<string>();
  const deduplicated: AudioDigestItem[] = [];
  for (const item of rawItems) {
    if (seenDedupKeys.has(item.dedupKey)) continue;
    seenDedupKeys.add(item.dedupKey);
    deduplicated.push(item);
  }

  // Filter by listening history mode ("new_only" vs "all")
  const playedSet = new Set(playedIds);
  let skippedPlayedCount = 0;
  const filteredItems = deduplicated.filter((item) => {
    if (effectiveMode === 'all') return true;
    if (playedSet.has(item.id)) {
      skippedPlayedCount += 1;
      return false;
    }
    return true;
  });

  // Optional empty-section announcements (only if user opted in)
  if (preferences.announceEmptySections && emptySectionNotices.length > 0) {
    const seenEmpty = new Set<string>();
    for (const notice of emptySectionNotices) {
      if (seenEmpty.has(notice.featureId)) continue;
      seenEmpty.add(notice.featureId);
      const label = notice.label || getSectionLabel(notice.featureId);
      const text = hi
        ? `आपके ${label} सेक्शन में अभी कोई नया अपडेट नहीं है।`
        : en
          ? `Your ${label} section has no new updates.`
          : `Aapke ${label} section mein abhi koi naya update nahi hai.`;
      filteredItems.push({
        id: `empty:${notice.featureId}`,
        dedupKey: `empty:${notice.featureId}`,
        featureId: notice.featureId,
        featureTitle: label,
        bucket: 'empty_notice',
        title: `${label} (No new updates)`,
        sourceLabel: label,
        summarySpeechText: text,
        hasFullContent: false,
      });
    }
  }

  // Attach natural spoken transition prefixes & normalize pronunciation
  const finalItems: AudioDigestItem[] = filteredItems.map((item, index) => {
    const prev = index > 0 ? filteredItems[index - 1] : null;
    const leadIn = getTransitionLeadIn({
      isFirst: index === 0,
      prevBucket: prev?.bucket ?? null,
      prevFeatureId: prev?.featureId ?? null,
      item,
      language,
    });
    const combinedSummary = leadIn
      ? `${leadIn} ${item.summarySpeechText}`
      : item.summarySpeechText;

    return {
      ...item,
      summarySpeechText: normalizeTextForNaturalSpeech(combinedSummary, language),
      fullSpeechText: item.fullSpeechText
        ? normalizeTextForNaturalSpeech(item.fullSpeechText, language)
        : undefined,
    };
  });

  return {
    items: finalItems,
    totalBeforeHistoryFilter: deduplicated.length,
    skippedPlayedCount,
  };
}
