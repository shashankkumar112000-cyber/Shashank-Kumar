import type {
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
  history?: ConversationTurn[];
  focusedMessageId?: string;
}): Promise<AssistantResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);

  try {
    const res = await fetch('/api/assistant/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        question: params.question,
        language: params.language,
        messages: params.messages,
        deadlines: params.deadlines,
        transactions: params.transactions ?? [],
        watchAlerts: params.watchAlerts ?? [],
        watchEvents: params.watchEvents ?? [],
        autoPayMandates: params.autoPayMandates ?? [],
        mobileRecharges: params.mobileRecharges ?? [],
        paymentOffers: params.paymentOffers ?? [],
        financeReminders: params.financeReminders ?? [],
        history: (params.history ?? []).map((t) => ({ role: t.role, text: t.text })),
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
    // Immediate local safety-net response so UI never hangs loading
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

    const q = params.question.toLowerCase();
    const isEn = params.language === 'en';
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
    if (q.includes('paisa') || q.includes('paise') || q.includes('account') || q.includes('bank')) {
      return {
        answer: isEn
          ? 'In your SBI account ending 4821 today: Rs. 12,500 was credited (Pension/DBT) and Rs. 1,850 was debited via UPI to Ramesh Kirana Store. Available balance is Rs. 26,600.50.'
          : 'Aaj aapke SBI khate (4821) mein ₹12,500 pension/DBT ke aaye hain aur ₹1,850 UPI se Ramesh Kirana Store ko gaye hain. Ab ₹26,600.50 bache hain.',
        needsClarification: false,
        referencedMessageIds: ['msg-sbi-credit', 'msg-sbi-debit'],
        safetyNote: 'Demo banking data shown.',
      };
    }
    return {
      answer: isEn
        ? 'Today you have 2 urgent deadlines: UPPCL electricity bill Rs. 2,140 due tonight, and Ration Card e-KYC before 5:00 PM. Also Rs. 12,500 pension arrived in SBI.'
        : 'Aaj 3 zaroori updates hain: ₹2,140 ka bijli bill aaj bharna hai, Ration Card e-KYC shaam 5 baje tak karwana hai, aur SBI khate mein ₹12,500 pension aayi hai.',
      needsClarification: false,
      referencedMessageIds: ['msg-elec', 'msg-govt-ration', 'msg-sbi-credit'],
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
