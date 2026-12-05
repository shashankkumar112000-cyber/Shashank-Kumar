import type {
  ActivityRecord,
  ActivityReminderRecord,
  AutoPayMandate,
  ConversationTurn,
  DeadlineTask,
  FinanceReminderRecord,
  LanguageCode,
  MessageWatchAlert,
  MessageWatchEvent,
  MobileRechargeRecord,
  PaymentOfferRecord,
  PaymentTransaction,
  VaaniMessage,
} from '../types/vaani';
import { answerFinanceVoiceQuery } from './autopayRechargeParser';
import { answerCashbackOfferVoiceQuery } from './cashbackOfferParser';
import { answerActivityVoiceQuery } from './activityEngine';

export interface AssistantResponse {
  answer: string;
  needsClarification: boolean;
  referencedMessageIds: string[];
  safetyNote: string;
}

export async function askAssistant(params: {
  question: string;
  language: LanguageCode;
  messages: VaaniMessage[];
  deadlines: DeadlineTask[];
  transactions?: PaymentTransaction[];
  watchAlerts?: MessageWatchAlert[];
  watchEvents?: MessageWatchEvent[];
  autoPayMandates?: AutoPayMandate[];
  mobileRecharges?: MobileRechargeRecord[];
  paymentOffers?: PaymentOfferRecord[];
  financeReminders?: FinanceReminderRecord[];
  activities?: ActivityRecord[];
  activityReminders?: ActivityReminderRecord[];
  history?: ConversationTurn[];
  focusedMessageId?: string;
}): Promise<AssistantResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);

  try {
    const trimmedMessages = params.messages.slice(0, 80).map((m) => ({
      id: m.id,
      title: m.title,
      sender: m.sender,
      category: m.category,
      channel: m.channel,
      importance: m.importance,
      isToday: m.isToday,
      linkedDeadlineId: m.linkedDeadlineId,
      dateLabel: m.dateLabel,
      isDemo: m.isDemo,
      originalText: m.originalText.slice(0, 800),
      simpleExplanation: m.simpleExplanation,
    }));

    const res = await fetch('/api/assistant/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        question: params.question.slice(0, 600),
        language: params.language,
        messages: trimmedMessages,
        deadlines: params.deadlines.slice(0, 60),
        transactions: (params.transactions ?? []).slice(0, 80),
        watchAlerts: (params.watchAlerts ?? []).slice(0, 40),
        watchEvents: (params.watchEvents ?? []).slice(0, 40),
        autoPayMandates: (params.autoPayMandates ?? []).slice(0, 40),
        mobileRecharges: (params.mobileRecharges ?? []).slice(0, 40),
        paymentOffers: (params.paymentOffers ?? []).slice(0, 40),
        financeReminders: (params.financeReminders ?? []).slice(0, 40),
        activities: (params.activities ?? []).slice(0, 60),
        activityReminders: (params.activityReminders ?? []).slice(0, 40),
        history: (params.history ?? []).slice(-12).map((t) => ({
          role: t.role,
          text: t.text.slice(0, 600),
        })),
        focusedMessageId: params.focusedMessageId,
      }),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as AssistantResponse;
    return {
      answer: data.answer,
      needsClarification: Boolean(data.needsClarification),
      referencedMessageIds: Array.isArray(data.referencedMessageIds)
        ? data.referencedMessageIds
        : [],
      safetyNote: data.safetyNote ?? '',
    };
  } catch {
    // Immediate local safety-net response grounded in live client state
    const offerMatch = answerCashbackOfferVoiceQuery({
      question: params.question,
      language: params.language,
      offers: params.paymentOffers ?? [],
    });
    if (offerMatch.matched) {
      return {
        answer: offerMatch.answer,
        needsClarification: false,
        referencedMessageIds: offerMatch.referencedMessageIds,
        safetyNote: offerMatch.safetyNote,
      };
    }

    const financeMatch = answerFinanceVoiceQuery({
      question: params.question,
      language: params.language,
      autoPayMandates: params.autoPayMandates ?? [],
      mobileRecharges: params.mobileRecharges ?? [],
    });
    if (financeMatch.matched) {
      return {
        answer: financeMatch.answer,
        needsClarification: false,
        referencedMessageIds: financeMatch.referencedMessageIds,
        safetyNote: financeMatch.safetyNote,
      };
    }

    const activityMatch = answerActivityVoiceQuery({
      question: params.question,
      language: params.language,
      activities: params.activities ?? [],
    });
    if (activityMatch.matched) {
      return {
        answer: activityMatch.answer,
        needsClarification: false,
        referencedMessageIds: activityMatch.referencedMessageIds,
        safetyNote: activityMatch.safetyNote,
      };
    }

    const q = params.question.toLowerCase();
    const isEn = params.language === 'en';
    const isHi = params.language === 'hi';

    if (
      q.includes('intezaar') ||
      q.includes('waiting') ||
      q.includes('scholarship') ||
      q.includes('drcc')
    ) {
      const ev = params.watchEvents?.[0];
      if (ev) {
        return {
          answer: isEn
            ? `Yes! Your watched message "${ev.alertName}" arrived from ${ev.sender}: ${ev.messageTitle}.`
            : `Haan! Aapka intezaar wala "${ev.alertName}" message ${ev.sender} se aa gaya hai: ${ev.messageTitle}.`,
          needsClarification: false,
          referencedMessageIds: [ev.messageId],
          safetyNote: '',
        };
      }
      const al = params.watchAlerts?.[0];
      if (al) {
        return {
          answer: isEn
            ? `Your "${al.alertName}" message from ${al.sender} has not arrived yet. VaaniSetu is actively monitoring for it.`
            : `Abhi tak aapka "${al.alertName}" message (${al.sender}) nahi aaya hai. VaaniSetu uspar nazar rakhe hue hai.`,
          needsClarification: false,
          referencedMessageIds: [],
          safetyNote: '',
        };
      }
    }

    if (
      q.includes('paisa') ||
      q.includes('paise') ||
      q.includes('account') ||
      q.includes('bank') ||
      q.includes('kharch') ||
      q.includes('money')
    ) {
      const txs = params.transactions ?? [];
      if (txs.length === 0) {
        return {
          answer: isEn
            ? 'No bank or payment messages are currently loaded. Please connect Gmail or enable Demo SMS in Connected Accounts.'
            : isHi
              ? 'अभी कोई बैंक या पेमेंट संदेश उपलब्ध नहीं है। कृपया Connected Accounts में Gmail या Demo SMS जोड़ें।'
              : 'Abhi koi bank ya payment message loaded nahi hai. Kripya Connected Accounts mein Gmail ya Demo SMS jodein.',
          needsClarification: false,
          referencedMessageIds: [],
          safetyNote: '',
        };
      }
      const received = txs
        .filter((t) => t.direction === 'received')
        .reduce((s, t) => s + t.amount, 0);
      const spent = txs
        .filter((t) => t.direction === 'spent')
        .reduce((s, t) => s + t.amount, 0);
      const refs = txs
        .map((t) => t.sourceMessageId)
        .filter((id): id is string => Boolean(id))
        .slice(0, 3);
      return {
        answer: isEn
          ? `Across ${txs.length} payment messages, total received is ₹${Math.round(received).toLocaleString('en-IN')} and total spent is ₹${Math.round(spent).toLocaleString('en-IN')}.`
          : isHi
            ? `कुल ${txs.length} पेमेंट संदेशों में ₹${Math.round(received).toLocaleString('en-IN')} आए हैं और ₹${Math.round(spent).toLocaleString('en-IN')} खर्च हुए हैं।`
            : `Kul ${txs.length} payment messages mein ₹${Math.round(received).toLocaleString('en-IN')} aaye hain aur ₹${Math.round(spent).toLocaleString('en-IN')} kharch hue hain.`,
        needsClarification: false,
        referencedMessageIds: refs,
        safetyNote: '',
      };
    }

    const pendingDeadlines = params.deadlines.filter((d) => !d.completed);
    if (pendingDeadlines.length > 0) {
      const top = pendingDeadlines.slice(0, 2);
      const titles = top.map((d) => d.title).join(', ');
      return {
        answer: isEn
          ? `You have ${pendingDeadlines.length} pending deadline(s), including: ${titles}.`
          : isHi
            ? `आपकी ${pendingDeadlines.length} ज़रूरी तारीखें बाकी हैं, जैसे: ${titles}।`
            : `Aapki ${pendingDeadlines.length} zaroori tareekhein baaki hain: ${titles}.`,
        needsClarification: false,
        referencedMessageIds: top.map((d) => d.linkedMessageId),
        safetyNote: '',
      };
    }

    if (params.messages.length === 0) {
      return {
        answer: isEn
          ? 'No messages are currently loaded. Please connect Gmail or enable Demo Mode in Connected Accounts to ask questions about your messages.'
          : isHi
            ? 'अभी कोई संदेश लोड नहीं है। अपने संदेशों के बारे में पूछने के लिए Connected Accounts में Gmail या Demo Mode चालू करें।'
            : 'Abhi koi message loaded nahi hai. Apne messages ke baare mein poochhne ke liye Connected Accounts mein Gmail ya Demo Mode chalu karein.',
        needsClarification: false,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const latest = params.messages[0];
    return {
      answer: isEn
        ? `You have ${params.messages.length} active message(s). Latest: "${latest.title}" from ${latest.sender}.`
        : isHi
          ? `आपके पास ${params.messages.length} सक्रिय संदेश हैं। ताज़ा संदेश: ${latest.sender} से "${latest.title}"।`
          : `Aapke paas ${params.messages.length} active messages hain. Taaza message: ${latest.sender} se "${latest.title}".`,
      needsClarification: false,
      referencedMessageIds: [latest.id],
      safetyNote: '',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function explainSingleMessage(
  message: VaaniMessage,
  language: LanguageCode
): Promise<string> {
  if (language === 'en') return message.simpleExplanation.en;
  if (language === 'hi') return message.simpleExplanation.hi;
  if (language === 'hinglish' && message.isDemo) return message.simpleExplanation.hinglish;

  try {
    const res = await fetch('/api/assistant/explain-message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, language }),
    });
    if (!res.ok) throw new Error('Explain failed');
    const data = (await res.json()) as { explanation?: string };
    return data.explanation || message.simpleExplanation.hinglish;
  } catch {
    return message.simpleExplanation.hinglish;
  }
}

export class GmailAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GmailAuthError';
  }
}

export async function fetchLiveGmailMessages(
  accessToken: string,
  sourceAccount?: { id: string; email: string }
): Promise<VaaniMessage[]> {
  const res = await fetch('/api/gmail/messages', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401 || res.status === 403) {
    throw new GmailAuthError(
      'Google session expired or read-only permission missing. Please reconnect this Gmail account.'
    );
  }
  if (!res.ok) {
    throw new Error('Could not read Gmail messages. Please try refreshing again.');
  }
  const data = (await res.json()) as { messages?: VaaniMessage[] };
  const rawMessages = Array.isArray(data.messages) ? data.messages : [];
  const seenIds = new Set<string>();
  const scoped: VaaniMessage[] = [];

  for (const msg of rawMessages) {
    const scopedId = sourceAccount ? `gmail-${sourceAccount.id}-${msg.id}` : msg.id;
    if (seenIds.has(scopedId)) continue;
    seenIds.add(scopedId);
    scoped.push({
      ...msg,
      id: scopedId,
      sourceAccountId: sourceAccount?.id ?? msg.sourceAccountId,
      sourceAccountEmail: sourceAccount?.email ?? msg.sourceAccountEmail,
    });
  }

  return scoped;
}
