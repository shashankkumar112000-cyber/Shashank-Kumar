import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { createHash, randomBytes } from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  getGmailAccountForUser,
  hashToken,
  listGmailAccountsForUser,
  revokeSessionByHash,
  updateGmailAccountSyncStats,
  writeAuthAuditLog,
  type GmailAccountRow,
} from './server/authVault.ts';
import {
  BackendGmailTokenError,
  buildGoogleAuthorizationUrl,
  buildSessionPayload,
  clearSessionCookie,
  disconnectGmailAccountForUser,
  emitMobileDeviceCookie,
  getAuthConfigStatus,
  getValidGmailAccessToken,
  handleDisconnectMobile,
  handleSendMobileOtp,
  handleVerifyMobileOtp,
  processGoogleOAuthCallback,
  requireAuthenticatedSession,
  requireCsrfAndOrigin,
  resolveSessionMiddleware,
  serializeGmailAccountForClient,
} from './server/authEngine.ts';
import {
  dismissFinanceReminderForScope,
  getFinanceStateForScope,
  restoreFinanceReminderForScope,
  saveAutoPaySettingsForScope,
  upsertFinanceRecordsForScope,
} from './server/financeVault.ts';
import {
  deleteKhaasPalForScope,
  getSharedKhaasPalByCode,
  listKhaasPalForScope,
  respondSharedKhaasPalRsvp,
  upsertKhaasPalForScope,
} from './server/khaasPalVault.ts';
import { DEMO_KHAAS_PAL_INVITATIONS } from './src/data/demoKhaasPal.ts';
import {
  answerFinanceVoiceQuery,
  extractAutoPayAndRechargeRecords,
  getLocalTodayIso,
} from './src/services/autopayRechargeParser.ts';
import {
  answerCashbackOfferVoiceQuery,
  extractPaymentOffers,
} from './src/services/cashbackOfferParser.ts';
import {
  classifyGmailEmailDeterministic,
  extractGmailHighlights,
  GMAIL_PRIMARY_CATEGORIES,
} from './src/services/gmailClassifier.ts';
import {
  answerActivityVoiceQuery,
} from './src/services/activityEngine.ts';
import type {
  ActivityRecord,
  ActivityReminderRecord,
  AutoPayMandate,
  AutoPayNotificationSettings,
  FinanceReminderRecord,
  FinanceSourceChannel,
  GmailEmailAttachment,
  GmailEmailCategory,
  GmailEmailItem,
  GmailInboxPageResult,
  MobileRechargeRecord,
  PaymentOfferRecord,
} from './src/types/vaani.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(resolveSessionMiddleware);
app.use('/api/auth', requireCsrfAndOrigin);
app.use('/api/gmail', requireCsrfAndOrigin);
app.use('/api/finance', requireCsrfAndOrigin);
app.use('/api/khaas-pal', requireCsrfAndOrigin);

const PORT = Number(process.env.PORT) || 3000;

let cachedGeminiKey = '';
let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiTtsKey = '';
let cachedGeminiTtsClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiKey = apiKey;
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedGeminiClient;
}

function getGeminiTtsClient(apiKey: string): GoogleGenAI {
  if (!cachedGeminiTtsClient || cachedGeminiTtsKey !== apiKey) {
    cachedGeminiTtsKey = apiKey;
    cachedGeminiTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedGeminiTtsClient;
}

const ALLOWED_LANGUAGES: Record<string, string> = {
  hinglish: 'Hinglish (Hindi + English)',
  hi: 'Hindi',
  en: 'English',
  mr: 'Marathi',
  ta: 'Tamil',
  te: 'Telugu',
  bn: 'Bengali',
  gu: 'Gujarati',
  kn: 'Kannada',
  pa: 'Punjabi',
  ml: 'Malayalam',
};

function resolveAllowedLanguage(code?: unknown, requestedName?: unknown): { code: string; name: string } {
  const rawCode = typeof code === 'string' ? code.trim().toLowerCase() : '';
  if (rawCode && ALLOWED_LANGUAGES[rawCode]) {
    return { code: rawCode, name: ALLOWED_LANGUAGES[rawCode] };
  }
  const rawName = typeof requestedName === 'string' ? requestedName.trim().toLowerCase() : '';
  for (const [k, label] of Object.entries(ALLOWED_LANGUAGES)) {
    if (label.toLowerCase() === rawName || k === rawName) {
      return { code: k, name: label };
    }
  }
  return { code: 'hinglish', name: ALLOWED_LANGUAGES.hinglish };
}

class BoundedLruCache<V> {
  private map = new Map<string, { value: V; expiresAt: number }>();
  private maxSize: number;
  private ttlMs: number;

  constructor(maxSize: number, ttlMs: number) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
  }

  get(key: string): V | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxSize) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }
}

const aiTranslateCache = new BoundedLruCache<{ translatedSections: string[]; fallbackUsed: boolean }>(100, 30 * 60 * 1000);
const aiTranslateInflight = new Map<string, Promise<{ translatedSections: string[]; fallbackUsed: boolean }>>();

const aiSummaryCache = new BoundedLruCache<{ headline: string; sections: Array<{ heading?: string; content: string }> }>(80, 30 * 60 * 1000);
const aiSummaryInflight = new Map<string, Promise<{ headline: string; sections: Array<{ heading?: string; content: string }> }>>();

const aiExplainCache = new BoundedLruCache<string>(120, 30 * 60 * 1000);

const ttsResponseCache = new BoundedLruCache<{ audioBase64: string; mimeType: string }>(60, 20 * 60 * 1000);
const ttsInflightRequests = new Map<string, Promise<{ audioBase64: string; mimeType: string }>>();

const aiRateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function enforceAiRateLimit(
  req: Request,
  res: Response,
  bucketName: string,
  maxPerWindow: number,
  windowMs = 60_000
): boolean {
  const clientIp = (req.ip || 'unknown').slice(0, 64);
  const key = `${bucketName}:${clientIp}`;
  const now = Date.now();

  if (aiRateLimitBuckets.size > 2000) {
    for (const [k, v] of aiRateLimitBuckets.entries()) {
      if (now >= v.resetAt) aiRateLimitBuckets.delete(k);
    }
  }

  const entry = aiRateLimitBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    aiRateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxPerWindow) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    res.status(429).json({
      code: 'RATE_LIMITED',
      retryAfterSeconds: retryAfter,
      error: `Too many requests right now. Please wait ${retryAfter}s and try again.`,
    });
    return false;
  }
  entry.count += 1;
  return true;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs = 20000, label = 'AI request'): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s.`) as Error & { status?: number };
          err.status = 504;
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function hashShortKey(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex').slice(0, 24);
}

const GMAIL_CACHE_TTL_MS = 5 * 60 * 1000;
const GMAIL_CACHE_MAX_ENTRIES = 120;
const gmailMessageCache = new Map<string, { expiresAt: number; data: unknown }>();

function hashBearerToken(authHeader: string): string {
  return createHash('sha256').update(authHeader).digest('hex').slice(0, 16);
}

function getCachedGmailPayload<T>(key: string): T | null {
  const entry = gmailMessageCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    gmailMessageCache.delete(key);
    return null;
  }
  // Refresh LRU order
  gmailMessageCache.delete(key);
  gmailMessageCache.set(key, entry);
  return entry.data as T;
}

function setCachedGmailPayload(key: string, data: unknown): void {
  if (!gmailMessageCache.has(key) && gmailMessageCache.size >= GMAIL_CACHE_MAX_ENTRIES) {
    const oldestKey = gmailMessageCache.keys().next().value;
    if (oldestKey !== undefined) {
      gmailMessageCache.delete(oldestKey);
    }
  }
  gmailMessageCache.set(key, {
    expiresAt: Date.now() + GMAIL_CACHE_TTL_MS,
    data,
  });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 15000
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (true) {
        const current = nextIndex;
        nextIndex += 1;
        if (current >= items.length) break;
        results[current] = await worker(items[current], current);
      }
    })
  );

  return results;
}

interface IncomingMessage {
  id: string;
  category: string;
  sender: string;
  channel: string;
  dateLabel: string;
  isToday?: boolean;
  importance: string;
  isDemo?: boolean;
  title: string;
  originalText: string;
  hasSensitiveOtpOrPin?: boolean;
  sourceAccountEmail?: string;
}

interface IncomingDeadline {
  id: string;
  title: string;
  deadlineLabel: string;
  dueCategory: string;
  completed: boolean;
  sourceName: string;
  linkedMessageId: string;
}

interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface IncomingTransaction {
  id: string;
  sourceMessageId?: string;
  direction: 'received' | 'spent';
  amount: number;
  counterparty: string;
  purpose: string;
  category: string;
  dateIso: string;
  dateLabel: string;
}

interface IncomingWatchAlert {
  id: string;
  alertName: string;
  sender: string;
  keywords: string[];
  status: string;
  matchedMessageIds: string[];
  lastMatchedAtLabel?: string;
}

interface IncomingWatchEvent {
  id: string;
  alertName: string;
  messageId: string;
  messageTitle: string;
  sender: string;
  triggeredAtLabel: string;
}

function isAmbiguousQuery(q: string): boolean {
  const clean = q.trim().toLowerCase();
  if (clean.length < 4) return true;
  const vaguePhrases = [
    'hmm',
    'hello',
    'hi',
    'kya',
    'what',
    'wo wala',
    'batao',
    'check karo',
    'paisa',
    'message',
    'bill',
    'help',
    'test',
  ];
  if (vaguePhrases.includes(clean)) return true;
  // Unclear noise / repeated characters
  if (/^([a-z])\1{3,}$/i.test(clean)) return true;
  return false;
}

function deterministicFallbackAnswer(
  question: string,
  language: string,
  messages: IncomingMessage[],
  deadlines: IncomingDeadline[],
  focusedMessage?: IncomingMessage,
  transactions: IncomingTransaction[] = [],
  watchAlerts: IncomingWatchAlert[] = [],
  watchEvents: IncomingWatchEvent[] = [],
  autoPayMandates: AutoPayMandate[] = [],
  mobileRecharges: MobileRechargeRecord[] = [],
  paymentOffers: PaymentOfferRecord[] = [],
  activities: ActivityRecord[] = []
): {
  answer: string;
  needsClarification: boolean;
  referencedMessageIds: string[];
  safetyNote: string;
} {
  const q = question.toLowerCase();
  const isHi = language === 'hi';
  const isEn = language === 'en';

  if (isAmbiguousQuery(question)) {
    return {
      answer: isEn
        ? 'I want to make sure I help with the right thing. Could you tell me clearly whether you are asking about your bank account, electricity or water bill, hospital visit, or today’s important messages?'
        : isHi
          ? 'मैं सही जानकारी देना चाहता हूँ, कृपया थोड़ा स्पष्ट बताएं — क्या आप बैंक खाते के पैसे, बिजली/पानी के बिल, अस्पताल की तारीख, या आज के जरूरी संदेशों के बारे में पूछ रहे हैं?'
          : 'Main aapko bilkul sahi jankari dena chahta hoon. Kripya thoda saaf batayein — kya aap bank khate ke paise, bijli/paani ke bill, doctor appointment, ya aaj ke zaroori messages ke baare mein pooch rahe hain?',
      needsClarification: true,
      referencedMessageIds: [],
      safetyNote: '',
    };
  }

  // OTP / PIN safety check
  if (q.includes('otp') || q.includes('pin') || q.includes('password') || q.includes('cvv')) {
    const sensitiveMsg = messages.find((m) => m.hasSensitiveOtpOrPin);
    return {
      answer: isEn
        ? 'Safety reminder: Never share any OTP, bank PIN, or delivery code over a phone call. If you need a delivery or verification code from your inbox, open that message directly and tap "Show Code" only when needed.'
        : isHi
          ? 'सुरक्षा सलाह: कभी भी फोन कॉल पर किसी को OTP, बैंक पिन या कोड न बताएं। यदि आपको किसी संदेश का कोड देखना है, तो सीधे उस संदेश को खोलकर "Show Code" दबाएं।'
          : 'Suraksha salah: Kisi ko bhi phone call par OTP, bank PIN ya password mat batayein. Agar aapko kisi message ka delivery code dekhna hai, toh message kholkar "Show Code" dabayein.',
      needsClarification: false,
      referencedMessageIds: sensitiveMsg ? [sensitiveMsg.id] : [],
      safetyNote: 'VaaniSetu never reads OTPs aloud automatically to protect your security.',
    };
  }

  // Context-focused message follow-up
  if (focusedMessage) {
    return {
      answer: isEn
        ? `Regarding "${focusedMessage.title}" from ${focusedMessage.sender} (${focusedMessage.dateLabel}): ${focusedMessage.originalText}`
        : `Is message (${focusedMessage.title} - ${focusedMessage.sender}) ke baare mein: ${focusedMessage.originalText}`,
      needsClarification: false,
      referencedMessageIds: [focusedMessage.id],
      safetyNote: focusedMessage.hasSensitiveOtpOrPin
        ? 'Keep delivery codes and OTPs private.'
        : '',
    };
  }

  // Cashback & Payment-App Offers dedicated voice query grounding
  const offerMatch = answerCashbackOfferVoiceQuery({
    question,
    language,
    offers: paymentOffers,
  });
  if (offerMatch.matched) {
    return {
      answer: offerMatch.answer,
      needsClarification: false,
      referencedMessageIds: offerMatch.referencedMessageIds,
      safetyNote: offerMatch.safetyNote,
    };
  }

  // AutoPay & Mobile Recharge dedicated voice query grounding
  const financeMatch = answerFinanceVoiceQuery({
    question,
    language,
    autoPayMandates,
    mobileRecharges,
  });
  if (financeMatch.matched) {
    return {
      answer: financeMatch.answer,
      needsClarification: false,
      referencedMessageIds: financeMatch.referencedMessageIds,
      safetyNote: financeMatch.safetyNote,
    };
  }

  // My Activities dedicated voice query grounding
  const activityMatch = answerActivityVoiceQuery({
    question,
    language: language as 'en' | 'hi' | 'hinglish',
    activities,
  });
  if (activityMatch.matched) {
    return {
      answer: activityMatch.answer,
      needsClarification: false,
      referencedMessageIds: activityMatch.referencedMessageIds,
      safetyNote: activityMatch.safetyNote,
    };
  }

  // Message Watch (Intezaar Wale Messages) check
  if (
    q.includes('intezaar') ||
    q.includes('waiting') ||
    q.includes('message watch') ||
    q.includes('scholarship') ||
    q.includes('drcc') ||
    q.includes('dicc') ||
    q.includes('result') ||
    q.includes('इंतज़ार') ||
    q.includes('स्कॉलरशिप')
  ) {
    const matchingAlert =
      watchAlerts.find((a) => {
        const nameLower = a.alertName.toLowerCase();
        const senderLower = a.sender.toLowerCase();
        return (
          q.includes(nameLower) ||
          q.includes(senderLower) ||
          a.keywords.some((k) => q.includes(k.toLowerCase()))
        );
      }) ?? watchAlerts[0];

    const matchingEvent = matchingAlert
      ? watchEvents.find((e) => e.alertName === matchingAlert.alertName)
      : watchEvents[0];

    if (matchingEvent) {
      return {
        answer: isEn
          ? `Yes! Your watched message "${matchingEvent.alertName}" arrived from ${matchingEvent.sender} (${matchingEvent.messageTitle}).`
          : isHi
            ? `जी हाँ! आपका इंतज़ार वाला "${matchingEvent.alertName}" संदेश (${matchingEvent.sender}) आ गया है: ${matchingEvent.messageTitle}।`
            : `Haan! Aapka intezaar wala "${matchingEvent.alertName}" message ${matchingEvent.sender} se aa gaya hai: ${matchingEvent.messageTitle}.`,
        needsClarification: false,
        referencedMessageIds: [matchingEvent.messageId],
        safetyNote: '',
      };
    }

    if (matchingAlert) {
      return {
        answer: isEn
          ? `Your "${matchingAlert.alertName}" message from ${matchingAlert.sender} has not arrived yet. VaaniSetu is actively watching for it and will notify you right away.`
          : isHi
            ? `अभी तक आपका "${matchingAlert.alertName}" संदेश (${matchingAlert.sender}) नहीं आया है। वाणीसेतु उस पर नज़र रखे हुए है और आते ही आपको सूचित करेगा।`
            : `Abhi tak aapka "${matchingAlert.alertName}" message (${matchingAlert.sender}) nahi aaya hai. VaaniSetu uspar nazar rakhe hue hai aur aate hi aapko turant notify karega.`,
        needsClarification: false,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }
  }

  // Who sent me money / received
  if (
    (q.includes('kisne') || q.includes('who') || q.includes('kahan se') || q.includes('किसने')) &&
    (q.includes('paise') || q.includes('paisa') || q.includes('bheje') || q.includes('sent') || q.includes('received') || q.includes('पैसे') || q.includes('भेजे'))
  ) {
    const received = transactions.filter((t) => t.direction === 'received');
    const totalRecv = received.reduce((sum, t) => sum + t.amount, 0);
    const refIds = received.map((r) => r.sourceMessageId).filter((id): id is string => Boolean(id)).slice(0, 6);

    if (received.length === 0) {
      return {
        answer: isEn
          ? 'No incoming payment credits were found in your currently connected messages or SMS records.'
          : isHi
            ? 'आपके जुड़े हुए संदेशों में अभी तक पैसे आने का कोई रिकॉर्ड नहीं मिला है।'
            : 'Aapke jude hue messages mein abhi paise aane ka koi record nahi mila hai.',
        needsClarification: false,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const topCredits = received
      .slice(0, 3)
      .map((t) => `${t.counterparty} (₹${Math.round(t.amount).toLocaleString('en-IN')}, ${t.dateLabel})`)
      .join(', ');

    if (isEn) {
      return {
        answer: `You received ₹${Math.round(totalRecv).toLocaleString('en-IN')} across ${received.length} credit${received.length === 1 ? '' : 's'}, including: ${topCredits}.`,
        needsClarification: false,
        referencedMessageIds: refIds,
        safetyNote: 'Figures summarized from your connected messages and payment alerts.',
      };
    }
    if (isHi) {
      return {
        answer: `आपको कुल ${received.length} बार में ₹${Math.round(totalRecv).toLocaleString('en-IN')} मिले हैं, जिनमें शामिल हैं: ${topCredits}।`,
        needsClarification: false,
        referencedMessageIds: refIds,
        safetyNote: 'यह जानकारी आपके जुड़े संदेशों से ली गई है।',
      };
    }
    return {
      answer: `Aapko kul ${received.length} baar mein ₹${Math.round(totalRecv).toLocaleString('en-IN')} mile hain, jismein shaamil hain: ${topCredits}.`,
      needsClarification: false,
      referencedMessageIds: refIds,
      safetyNote: 'Sirf aapke messages aur payment alerts ke sahi aankde dikhaye gaye hain.',
    };
  }

  // Electricity bills summary
  if (
    (q.includes('electricity') || q.includes('bijli') || q.includes('बिजली')) &&
    (q.includes('summary') || q.includes('mahine') || q.includes('month') || q.includes('kitna') || q.includes('pichhle') || q.includes('पिछले') || q.includes('महीने'))
  ) {
    const elecMsgs = messages.filter((m) =>
      /electricity|bijli|uppcl|bescom|tata power|discom|power bill/i.test(`${m.title} ${m.sender} ${m.originalText}`)
    );
    const elecTxs = transactions.filter((t) =>
      /electricity|bijli|uppcl|bescom|power/i.test(`${t.counterparty} ${t.purpose}`)
    );
    const elecDeadlines = deadlines.filter(
      (d) => !d.completed && /electricity|bijli|uppcl|bescom|power/i.test(`${d.title} ${d.sourceName}`)
    );
    const refIds = Array.from(
      new Set([
        ...elecMsgs.map((m) => m.id),
        ...elecDeadlines.map((d) => d.linkedMessageId),
        ...elecTxs.map((t) => t.sourceMessageId).filter((id): id is string => Boolean(id)),
      ])
    ).slice(0, 4);

    if (elecMsgs.length === 0 && elecTxs.length === 0 && elecDeadlines.length === 0) {
      return {
        answer: isEn
          ? 'No electricity bill alerts or payments are currently present in your connected messages.'
          : isHi
            ? 'आपके जुड़े संदेशों में अभी बिजली बिल से जुड़ी कोई जानकारी उपलब्ध नहीं है।'
            : 'Aapke jude hue messages mein abhi bijli bill ki koi jankari nahi mili hai.',
        needsClarification: false,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const paidTotal = elecTxs
      .filter((t) => t.direction === 'spent')
      .reduce((s, t) => s + t.amount, 0);
    const partsEn: string[] = [];
    const partsHi: string[] = [];
    const partsHinglish: string[] = [];
    if (paidTotal > 0) {
      partsEn.push(`recorded electricity payments of ₹${Math.round(paidTotal).toLocaleString('en-IN')}`);
      partsHi.push(`₹${Math.round(paidTotal).toLocaleString('en-IN')} का बिजली भुगतान दर्ज है`);
      partsHinglish.push(`₹${Math.round(paidTotal).toLocaleString('en-IN')} ka bijli bill payment darj hai`);
    }
    if (elecDeadlines.length > 0) {
      partsEn.push(`pending bill "${elecDeadlines[0].title}" (${elecDeadlines[0].deadlineLabel})`);
      partsHi.push(`बकाया बिल "${elecDeadlines[0].title}" (${elecDeadlines[0].deadlineLabel}) है`);
      partsHinglish.push(`abhi "${elecDeadlines[0].title}" due hai (${elecDeadlines[0].deadlineLabel})`);
    } else if (elecMsgs.length > 0 && paidTotal === 0) {
      partsEn.push(`latest alert: ${elecMsgs[0].title}`);
      partsHi.push(`ताज़ा संदेश: ${elecMsgs[0].title}`);
      partsHinglish.push(`taaza alert: ${elecMsgs[0].title}`);
    }

    return {
      answer: isEn
        ? `Your electricity bill details: ${partsEn.join('; ')}.`
        : isHi
          ? `आपके बिजली बिल का विवरण: ${partsHi.join(' और ')}।`
          : `Aapke bijli bill ka hisaab: ${partsHinglish.join(' aur ')}.`,
      needsClarification: false,
      referencedMessageIds: refIds,
      safetyNote: '',
    };
  }

  // Bank balance / money in or out
  if (
    q.includes('paisa') ||
    q.includes('paise') ||
    q.includes('account') ||
    q.includes('khata') ||
    q.includes('khate') ||
    q.includes('money') ||
    q.includes('bank') ||
    q.includes('balance') ||
    q.includes('aaye') ||
    q.includes('gaye') ||
    q.includes('पैसे') ||
    q.includes('खाते')
  ) {
    const bankMsgs = messages.filter((m) => m.category === 'Banking');
    const refIds = Array.from(
      new Set([
        ...bankMsgs.map((m) => m.id),
        ...transactions.map((t) => t.sourceMessageId).filter((id): id is string => Boolean(id)),
      ])
    ).slice(0, 4);

    if (transactions.length === 0 && bankMsgs.length === 0) {
      return {
        answer: isEn
          ? 'No bank or payment messages are currently connected. Enable Demo SMS or connect Gmail in Connected Accounts to check money updates.'
          : isHi
            ? 'अभी कोई बैंक या पेमेंट संदेश जुड़ा नहीं है। पैसे की जानकारी देखने के लिए Connected Accounts में Demo SMS या Gmail जोड़ें।'
            : 'Abhi koi bank ya payment message juda nahi hai. Paise ka hisaab dekhne ke liye Connected Accounts mein Demo SMS ya Gmail connect karein.',
        needsClarification: false,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const totalIn = transactions.filter((t) => t.direction === 'received').reduce((s, t) => s + t.amount, 0);
    const totalOut = transactions.filter((t) => t.direction === 'spent').reduce((s, t) => s + t.amount, 0);
    let balanceSnippet = '';
    for (const m of bankMsgs) {
      const balMatch = m.originalText.match(/(?:avl|available)\s*bal(?:ance)?[^₹\d]*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
      if (balMatch?.[1]) {
        balanceSnippet = balMatch[1];
        break;
      }
    }

    if (isEn) {
      return {
        answer: `From your connected alerts: total credited is ₹${Math.round(totalIn).toLocaleString('en-IN')} and total spent is ₹${Math.round(totalOut).toLocaleString('en-IN')}.${balanceSnippet ? ` Latest available balance shown is ₹${balanceSnippet}.` : ''}`,
        needsClarification: false,
        referencedMessageIds: refIds,
        safetyNote: 'Only exact figures present in your messages are reported. Never share bank OTPs.',
      };
    }
    if (isHi) {
      return {
        answer: `आपके जुड़े संदेशों के अनुसार कुल ₹${Math.round(totalIn).toLocaleString('en-IN')} आए हैं और ₹${Math.round(totalOut).toLocaleString('en-IN')} खर्च हुए हैं।${balanceSnippet ? ` उपलब्ध शेष राशि ₹${balanceSnippet} है।` : ''}`,
        needsClarification: false,
        referencedMessageIds: refIds,
        safetyNote: 'केवल संदेशों में मौजूद सही राशि बताई गई है।',
      };
    }
    return {
      answer: `Aapke jude hue messages ke hisaab se kul ₹${Math.round(totalIn).toLocaleString('en-IN')} aaye hain aur ₹${Math.round(totalOut).toLocaleString('en-IN')} kharch hue hain.${balanceSnippet ? ` Khate mein available balance ₹${balanceSnippet} hai.` : ''}`,
      needsClarification: false,
      referencedMessageIds: refIds,
      safetyNote: 'Sirf aapke messages mein maujood sahi aankde bataye gaye hain.',
    };
  }

  // Bills / Electricity / Water / Deadlines
  if (
    q.includes('bill') ||
    q.includes('bijli') ||
    q.includes('water') ||
    q.includes('paani') ||
    q.includes('deadline') ||
    q.includes('tareekh') ||
    q.includes('due') ||
    q.includes('बिल') ||
    q.includes('बिजली') ||
    q.includes('तारीख')
  ) {
    const activeDeadlines = deadlines.filter((d) => !d.completed);
    const refIds = activeDeadlines.slice(0, 4).map((d) => d.linkedMessageId).filter(Boolean);
    if (activeDeadlines.length === 0) {
      return {
        answer: isEn
          ? 'You have no pending bills or upcoming deadlines right now.'
          : isHi
            ? 'अभी आपकी कोई बकाया अंतिम तारीख या बिल शेष नहीं है।'
            : 'Abhi aapki koi pending deadline ya bill baaki nahi hai.',
        needsClarification: false,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }

    const summaryList = activeDeadlines
      .slice(0, 3)
      .map((d) => `${d.title} (${d.deadlineLabel})`)
      .join(', ');

    if (isEn) {
      return {
        answer: `You have ${activeDeadlines.length} pending deadline${activeDeadlines.length === 1 ? '' : 's'}: ${summaryList}.`,
        needsClarification: false,
        referencedMessageIds: refIds,
        safetyNote: '',
      };
    }
    if (isHi) {
      return {
        answer: `आपकी ${activeDeadlines.length} अंतिम तारीखें बाकी हैं: ${summaryList}।`,
        needsClarification: false,
        referencedMessageIds: refIds,
        safetyNote: '',
      };
    }
    return {
      answer: `Aapki ${activeDeadlines.length} zaroori deadlines baaki hain: ${summaryList}.`,
      needsClarification: false,
      referencedMessageIds: refIds,
      safetyNote: '',
    };
  }

  // Hospital / Doctor
  if (
    q.includes('hospital') ||
    q.includes('doctor') ||
    q.includes('appointment') ||
    q.includes('opd') ||
    q.includes('अस्पताल') ||
    q.includes('डॉक्टर')
  ) {
    const hosp = messages.find((m) => m.category === 'Healthcare');
    if (!hosp) {
      return {
        answer: isEn
          ? 'No hospital or doctor appointment message was found in your active messages.'
          : isHi
            ? 'आपके संदेशों में अभी अस्पताल या डॉक्टर से जुड़ी कोई जानकारी नहीं मिली है।'
            : 'Aapke messages mein abhi hospital ya doctor appointment ki koi jankari nahi mili.',
        needsClarification: false,
        referencedMessageIds: [],
        safetyNote: '',
      };
    }
    return {
      answer: isEn
        ? `Healthcare update from ${hosp.sender} (${hosp.dateLabel}): ${hosp.title}. ${hosp.originalText.slice(0, 220)}`
        : isHi
          ? `${hosp.sender} से स्वास्थ्य संदेश (${hosp.dateLabel}): ${hosp.title}। ${hosp.originalText.slice(0, 220)}`
          : `${hosp.sender} se health update (${hosp.dateLabel}): ${hosp.title}. ${hosp.originalText.slice(0, 220)}`,
      needsClarification: false,
      referencedMessageIds: [hosp.id],
      safetyNote: '',
    };
  }

  // Today's important messages (computed dynamically from active messages & deadlines)
  const todayUrgent = messages.filter((m) => m.isToday || m.importance === 'urgent');
  const highlights = todayUrgent.length > 0 ? todayUrgent.slice(0, 3) : messages.slice(0, 3);
  const ids = highlights.map((m) => m.id);

  if (highlights.length === 0) {
    const pendingDeadlines = deadlines.filter((d) => !d.completed);
    if (pendingDeadlines.length > 0) {
      const top = pendingDeadlines.slice(0, 2).map((d) => `${d.title} (${d.deadlineLabel})`).join(', ');
      return {
        answer: isEn
          ? `You have ${pendingDeadlines.length} pending reminder${pendingDeadlines.length === 1 ? '' : 's'}: ${top}.`
          : isHi
            ? `आपके ${pendingDeadlines.length} जरूरी रिमाइंडर बाकी हैं: ${top}।`
            : `Aapke ${pendingDeadlines.length} zaroori updates baaki hain: ${top}.`,
        needsClarification: false,
        referencedMessageIds: pendingDeadlines.slice(0, 2).map((d) => d.linkedMessageId).filter(Boolean),
        safetyNote: '',
      };
    }
    return {
      answer: isEn
        ? 'There are no active messages or pending alerts loaded right now. You can connect Demo SMS or Gmail in Connected Accounts.'
        : isHi
          ? 'अभी कोई सक्रिय संदेश उपलब्ध नहीं है। आप Connected Accounts से Demo SMS या Gmail जोड़ सकते हैं।'
          : 'Abhi koi active message nahi hai. Aap Connected Accounts mein jakar Demo SMS ya Gmail connect kar sakte hain.',
      needsClarification: false,
      referencedMessageIds: [],
      safetyNote: '',
    };
  }

  const bulletSummary = highlights
    .map((m, idx) => `(${idx + 1}) ${m.title} — ${m.sender}`)
    .join('. ');

  if (isEn) {
    return {
      answer: `Here are your ${highlights.length} key updates: ${bulletSummary}.`,
      needsClarification: false,
      referencedMessageIds: ids,
      safetyNote: '',
    };
  }
  if (isHi) {
    return {
      answer: `आपके ${highlights.length} प्रमुख अपडेट: ${bulletSummary}।`,
      needsClarification: false,
      referencedMessageIds: ids,
      safetyNote: '',
    };
  }
  return {
    answer: `Aapke ${highlights.length} zaroori updates: ${bulletSummary}.`,
    needsClarification: false,
    referencedMessageIds: ids,
    safetyNote: '',
  };
}

app.post('/api/assistant/ask', async (req: Request, res: Response) => {
  if (!enforceAiRateLimit(req, res, 'assistant_ask', 30)) return;
  try {
    const {
      question,
      language: rawLanguage = 'hinglish',
      messages = [],
      deadlines = [],
      transactions = [],
      watchAlerts = [],
      watchEvents = [],
      autoPayMandates = [],
      mobileRecharges = [],
      paymentOffers = [],
      financeReminders = [],
      activities = [],
      activityReminders = [],
      history = [],
      focusedMessageId,
    } = req.body as {
      question: string;
      language?: string;
      messages?: IncomingMessage[];
      deadlines?: IncomingDeadline[];
      transactions?: IncomingTransaction[];
      watchAlerts?: IncomingWatchAlert[];
      watchEvents?: IncomingWatchEvent[];
      autoPayMandates?: AutoPayMandate[];
      mobileRecharges?: MobileRechargeRecord[];
      paymentOffers?: PaymentOfferRecord[];
      financeReminders?: FinanceReminderRecord[];
      activities?: ActivityRecord[];
      activityReminders?: ActivityReminderRecord[];
      history?: HistoryTurn[];
      focusedMessageId?: string;
    };

    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Please speak or type a question.' });
      return;
    }

    const safeQuestion = question.trim().slice(0, 1500);
    const safeLang = resolveAllowedLanguage(rawLanguage, rawLanguage);
    const language = safeLang.code;
    const safeMessages = Array.isArray(messages) ? messages.slice(0, 80) : [];
    const safeDeadlines = Array.isArray(deadlines) ? deadlines.slice(0, 50) : [];
    const safeTransactions = Array.isArray(transactions) ? transactions.slice(0, 120) : [];
    const safeWatchAlerts = Array.isArray(watchAlerts) ? watchAlerts.slice(0, 40) : [];
    const safeWatchEvents = Array.isArray(watchEvents) ? watchEvents.slice(0, 40) : [];
    const safeAutoPay = Array.isArray(autoPayMandates) ? autoPayMandates.slice(0, 40) : [];
    const safeRecharges = Array.isArray(mobileRecharges) ? mobileRecharges.slice(0, 40) : [];
    const safeOffers = Array.isArray(paymentOffers) ? paymentOffers.slice(0, 40) : [];
    const safeActivities = Array.isArray(activities) ? activities.slice(0, 60) : [];
    const safeActivityReminders = Array.isArray(activityReminders) ? activityReminders.slice(0, 40) : [];
    const safeHistory = Array.isArray(history) ? history.slice(-6) : [];

    const focusedMessage = focusedMessageId
      ? safeMessages.find((m) => m.id === focusedMessageId)
      : undefined;

    const ai = getGeminiClient();
    if (!ai) {
      const fallback = deterministicFallbackAnswer(
        safeQuestion,
        language,
        safeMessages,
        safeDeadlines,
        focusedMessage,
        safeTransactions,
        safeWatchAlerts,
        safeWatchEvents,
        safeAutoPay,
        safeRecharges,
        safeOffers,
        safeActivities
      );
      res.json(fallback);
      return;
    }

    const sanitizedMessages = safeMessages.map((m) => {
      const rawBody = String(m.originalText || '').slice(0, 800);
      return {
        id: m.id,
        category: m.category,
        sender: m.sender,
        channel: m.channel,
        dateLabel: m.dateLabel,
        isToday: m.isToday,
        importance: m.importance,
        title: String(m.title || '').slice(0, 200),
        text: m.hasSensitiveOtpOrPin
          ? rawBody.replace(/\b\d{4,6}\b/g, '[PROTECTED_CODE]')
          : rawBody,
        ...(m.sourceAccountEmail ? { receivedInGmail: m.sourceAccountEmail } : {}),
      };
    });

    const sanitizedDeadlines = safeDeadlines.map((d) => ({
      id: d.id,
      title: d.title,
      deadlineLabel: d.deadlineLabel,
      dueCategory: d.dueCategory,
      completed: d.completed,
      sourceName: d.sourceName,
      linkedMessageId: d.linkedMessageId,
    }));

    const recentHistory = safeHistory
      .map((t) => `${t.role === 'user' ? 'User' : 'VaaniSetu'}: ${String(t.text || '').slice(0, 600)}`)
      .join('\n');

    const todayIso = getLocalTodayIso();
    const systemInstruction = `You are VaaniSetu, a warm, patient, trustworthy multilingual Personal Voice Intelligence Assistant for elderly people, rural users, and anyone who struggles with reading English or digital messages.

CRITICAL RULES:
1. Language Matching: Respond in the language the user spoke/wrote in OR their selected preference ("${safeLang.name}"). If the user speaks Hinglish (Roman Hindi + English), reply in warm, simple Hinglish. If Hindi script, reply in simple Hindi. Support Marathi, Tamil, Telugu, Bengali, Gujarati, Kannada, Punjabi, Malayalam, and simple English naturally.
2. Zero Hallucination & Strict Grounding: ONLY cite amounts, dates, senders, balances, deadlines, AutoPay mandates, Mobile Recharges, Cashback & Payment-App Offers, My Activities (appointments, bookings, collections, repairs, returns), and Message Watch records present in the provided context. NEVER invent financial amounts, expiry dates, promotional links, OTPs, PINs, or deadlines. If a field (like offer expiry date, recharge expiry date, or AutoPay debit amount) is null/unavailable, explicitly say it is not mentioned.
3. Unclear / Ambiguous / Noisy Speech: If the user's question is too vague, noisy, incomplete, or ambiguous (e.g., "wo wala paisa", "check karo", gibberish), set needsClarification=true and politely ask a simple clarifying question instead of guessing.
4. Privacy & Safety: Never reveal or read aloud OTPs/delivery codes unless explicitly requested with caution; remind users never to share OTPs over phone calls. Never disclose unmasked phone numbers.
5. Clarity for Elderly Users: Keep answers concise (2 to 4 short sentences), easy to listen to when read aloud, free of technical jargon, and warm in tone.
6. Today's date is ${todayIso}.`;

    const sanitizedTransactions = safeTransactions.map((t) => ({
      id: t.id,
      direction: t.direction,
      amount: t.amount,
      counterparty: t.counterparty,
      purpose: t.purpose,
      category: t.category,
      dateIso: t.dateIso,
      dateLabel: t.dateLabel,
    }));

    const sanitizedAutoPay = safeAutoPay.map((m) => ({
      id: m.id,
      serviceName: m.serviceName,
      amount: m.amount,
      mandateLimit: m.mandateLimit,
      activationDate: m.activationDate,
      nextPaymentDate: m.nextPaymentDate,
      lastPaymentDate: m.lastPaymentDate,
      paymentFrequency: m.paymentFrequency,
      paymentStatus: m.paymentStatus,
      mandateStatus: m.mandateStatus,
      paymentMethod: m.paymentMethod,
      sourceMessageId: m.sourceMessageId,
    }));

    const sanitizedRecharges = safeRecharges.map((r) => ({
      id: r.id,
      operator: r.operator,
      amount: r.amount,
      rechargeDate: r.rechargeDate,
      validityDays: r.validityDays,
      expiryDate: r.expiryDate,
      dataAllowance: r.dataAllowance,
      callingBenefits: r.callingBenefits,
      mobileNumberMasked: r.mobileNumberMasked,
      sourceMessageId: r.sourceMessageId,
    }));

    const sanitizedOffers = safeOffers.map((o) => ({
      id: o.id,
      paymentPlatform: o.paymentPlatform,
      merchantName: o.merchantName,
      offerType: o.offerType,
      offerTypeLabel: o.offerTypeLabel,
      applicableActivity: o.applicableActivity,
      cashbackAmount: o.cashbackAmount,
      discountAmount: o.discountAmount,
      rewardLabel: o.rewardLabel,
      minimumTransactionAmount: o.minimumTransactionAmount,
      maximumCashbackLimit: o.maximumCashbackLimit,
      offerDescription: o.offerDescription,
      expiryDate: o.expiryDate,
      termsAndConditions: o.termsAndConditions,
      offerStatus: o.offerStatus,
      sourceMessageId: o.sourceMessageId,
    }));

    const sanitizedActivities = safeActivities.map((a) => ({
      id: a.id,
      title: a.title,
      category: a.category,
      serviceProvider: a.serviceProvider,
      scheduledDateIso: a.scheduledDateIso,
      scheduledTimeLabel: a.scheduledTimeLabel,
      deadlineIso: a.deadlineIso,
      requiredAction: a.requiredAction,
      status: a.status,
      sourceMessageId: a.sourceMessageId,
      isDemo: a.isDemo,
    }));

    const promptContent = `Selected language preference: ${safeLang.name}
${focusedMessage ? `User is currently viewing this specific message: ${JSON.stringify(focusedMessage)}\n` : ''}
${recentHistory ? `Recent conversation:\n${recentHistory}\n` : ''}
Authorized Messages:
${JSON.stringify(sanitizedMessages)}

Tracked Deadlines:
${JSON.stringify(sanitizedDeadlines)}

Message Watch Alerts (Intezaar Wale Messages):
${JSON.stringify(safeWatchAlerts)}

Message Watch Received Events:
${JSON.stringify(safeWatchEvents)}

Parsed Payment & Transaction History:
${JSON.stringify(sanitizedTransactions)}

Tracked AutoPay Mandates & Subscriptions:
${JSON.stringify(sanitizedAutoPay)}

Tracked Mobile Recharge History:
${JSON.stringify(sanitizedRecharges)}

Tracked Cashback & Payment-App Offers:
${JSON.stringify(sanitizedOffers)}

Active Upcoming Financial Reminders:
${JSON.stringify(Array.isArray(financeReminders) ? financeReminders.slice(0, 40) : [])}

Tracked My Activities (Appointments, Pickups, Repairs, Servicing & Returns):
${JSON.stringify(sanitizedActivities)}

Active Activity Reminders:
${JSON.stringify(safeActivityReminders)}

User Question: "${safeQuestion}"`;

    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptContent,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description: 'Warm, clear spoken-friendly answer in the user language.',
              },
              needsClarification: {
                type: Type.BOOLEAN,
                description: 'True if the query was unclear/ambiguous and needs clarification.',
              },
              referencedMessageIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'IDs of messages used to answer this question.',
              },
              safetyNote: {
                type: Type.STRING,
                description: 'Optional short privacy/safety reminder if financial/OTP topic.',
              },
            },
            required: ['answer', 'needsClarification', 'referencedMessageIds', 'safetyNote'],
          },
        },
      }),
      18000,
      'Assistant response'
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      answer?: string;
      needsClarification?: boolean;
      referencedMessageIds?: string[];
      safetyNote?: string;
    };

    if (!parsed.answer) {
      throw new Error('Empty model response');
    }

    res.json({
      answer: parsed.answer,
      needsClarification: Boolean(parsed.needsClarification),
      referencedMessageIds: Array.isArray(parsed.referencedMessageIds)
        ? parsed.referencedMessageIds
        : [],
      safetyNote: parsed.safetyNote ?? '',
    });
  } catch (err) {
    console.error('Assistant /ask error, using grounded fallback:', err);
    const {
      question = '',
      language = 'hinglish',
      messages = [],
      deadlines = [],
      transactions = [],
      watchAlerts = [],
      watchEvents = [],
      autoPayMandates = [],
      mobileRecharges = [],
      paymentOffers = [],
      activities = [],
      focusedMessageId,
    } = req.body as {
      question?: string;
      language?: string;
      messages?: IncomingMessage[];
      deadlines?: IncomingDeadline[];
      transactions?: IncomingTransaction[];
      watchAlerts?: IncomingWatchAlert[];
      watchEvents?: IncomingWatchEvent[];
      autoPayMandates?: AutoPayMandate[];
      mobileRecharges?: MobileRechargeRecord[];
      paymentOffers?: PaymentOfferRecord[];
      activities?: ActivityRecord[];
      focusedMessageId?: string;
    };
    const safeLang = resolveAllowedLanguage(language, language);
    const safeMsgs = Array.isArray(messages) ? messages.slice(0, 80) : [];
    const focused = focusedMessageId
      ? safeMsgs.find((m) => m.id === focusedMessageId)
      : undefined;
    res.json(
      deterministicFallbackAnswer(
        String(question || ''),
        safeLang.code,
        safeMsgs,
        Array.isArray(deadlines) ? deadlines.slice(0, 50) : [],
        focused,
        Array.isArray(transactions) ? transactions.slice(0, 120) : [],
        Array.isArray(watchAlerts) ? watchAlerts.slice(0, 40) : [],
        Array.isArray(watchEvents) ? watchEvents.slice(0, 40) : [],
        Array.isArray(autoPayMandates) ? autoPayMandates.slice(0, 40) : [],
        Array.isArray(mobileRecharges) ? mobileRecharges.slice(0, 40) : [],
        Array.isArray(paymentOffers) ? paymentOffers.slice(0, 40) : [],
        Array.isArray(activities) ? activities.slice(0, 60) : []
      )
    );
  }
});

app.post('/api/message-watch/extract-alert', async (req: Request, res: Response) => {
  if (!enforceAiRateLimit(req, res, 'extract_alert', 25)) return;
  try {
    const {
      command = '',
      language: rawLanguage = 'hinglish',
      defaultCombo = 'sound_vibration',
    } = req.body as {
      command?: string;
      language?: string;
      defaultCombo?: string;
    };

    if (typeof command !== 'string' || !command.trim()) {
      res.status(400).json({ error: 'Command text required' });
      return;
    }

    const safeCommand = command.trim().slice(0, 1000);
    const safeLang = resolveAllowedLanguage(rawLanguage, rawLanguage);
    const allowedCombos = new Set([
      'sound_only',
      'vibration_only',
      'voice_only',
      'sound_vibration',
      'voice_vibration',
      'sound_voice_vibration',
    ]);
    const safeCombo = allowedCombos.has(defaultCombo) ? defaultCombo : 'sound_vibration';

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini unavailable; use local extraction.' });
      return;
    }

    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Extract structured Message Watch alert details from this user request (${safeLang.name}):
"${safeCommand}"
Default notificationCombo if not mentioned: "${safeCombo}".
Allowed categories: Banking, Bills, Healthcare, Government, Other.
Allowed notificationCombo values: sound_only, vibration_only, voice_only, sound_vibration, voice_vibration, sound_voice_vibration.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              alertName: { type: Type.STRING },
              sender: { type: Type.STRING },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              description: { type: Type.STRING },
              category: { type: Type.STRING },
              notificationCombo: { type: Type.STRING },
            },
            required: [
              'alertName',
              'sender',
              'keywords',
              'description',
              'category',
              'notificationCombo',
            ],
          },
        },
      }),
      15000,
      'Alert extraction'
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    res.json(parsed);
  } catch (err) {
    console.error('Message Watch extraction error:', err);
    res.status(500).json({ error: 'Failed to extract alert' });
  }
});

app.post('/api/assistant/explain-message', async (req: Request, res: Response) => {
  if (!enforceAiRateLimit(req, res, 'explain_msg', 30)) return;
  try {
    const { message, language: rawLanguage = 'hinglish' } = req.body as {
      message?: IncomingMessage;
      language?: string;
    };
    if (!message || typeof message !== 'object') {
      res.status(400).json({ error: 'Message required' });
      return;
    }

    const safeLang = resolveAllowedLanguage(rawLanguage, rawLanguage);
    const safeTitle = String(message.title || '').slice(0, 200);
    const safeSender = String(message.sender || '').slice(0, 120);
    const safeDate = String(message.dateLabel || '').slice(0, 80);
    const rawOriginal = String(message.originalText || '').slice(0, 4000);
    const safeBody = message.hasSensitiveOtpOrPin
      ? rawOriginal.replace(/\b\d{4,6}\b/g, '[PROTECTED_CODE]')
      : rawOriginal;

    const cacheKey = hashShortKey(`${safeLang.code}:${safeSender}:${safeTitle}:${safeBody}`);
    const cached = aiExplainCache.get(cacheKey);
    if (cached) {
      res.json({ explanation: cached });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        explanation: `${safeTitle} — ${safeBody}`,
      });
      return;
    }

    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Explain this message simply in ${safeLang.name} in 2-3 short, warm sentences suitable for an elderly person. Never invent numbers or deadlines.
Sender: ${safeSender}
Date: ${safeDate}
Subject/Title: ${safeTitle}
Body: ${safeBody}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              explanation: { type: Type.STRING },
            },
            required: ['explanation'],
          },
        },
      }),
      15000,
      'Message explanation'
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as { explanation?: string };
    const finalExplanation = parsed.explanation?.trim() || safeBody;
    aiExplainCache.set(cacheKey, finalExplanation);
    res.json({ explanation: finalExplanation });
  } catch (err) {
    console.error('Explain message error:', err);
    const { message } = req.body as { message?: IncomingMessage };
    res.json({ explanation: message?.originalText ?? 'Unable to summarize message.' });
  }
});

function resolveFinanceOwnerScope(req: Request, res: Response, ensureCookie: boolean): string {
  if (req.authContext) {
    return `user:${req.authContext.user.id}`;
  }
  if (req.mobileOwnerScope) {
    return req.mobileOwnerScope;
  }
  if (ensureCookie) {
    const rawTok = randomBytes(24).toString('base64url');
    emitMobileDeviceCookie(req, res, rawTok);
    const scope = `dev:${hashToken(rawTok)}`;
    req.mobileOwnerScope = scope;
    return scope;
  }
  return 'guest';
}

app.get('/api/finance/state', (req: Request, res: Response) => {
  try {
    const scope = resolveFinanceOwnerScope(req, res, false);
    const state = getFinanceStateForScope(scope);
    res.json(state);
  } catch (err) {
    console.error('Finance /state error:', err);
    res.status(500).json({ error: 'Unable to load AutoPay and Recharge records.' });
  }
});

app.post('/api/finance/sync', (req: Request, res: Response) => {
  try {
    const scope = resolveFinanceOwnerScope(req, res, true);
    const {
      autoPayMandates = [],
      mobileRecharges = [],
      paymentOffers = [],
    } = req.body as {
      autoPayMandates?: AutoPayMandate[];
      mobileRecharges?: MobileRechargeRecord[];
      paymentOffers?: PaymentOfferRecord[];
    };
    const safeMandates = Array.isArray(autoPayMandates) ? autoPayMandates : [];
    const safeRecharges = Array.isArray(mobileRecharges) ? mobileRecharges : [];
    const safeOffers = Array.isArray(paymentOffers) ? paymentOffers : [];
    upsertFinanceRecordsForScope(scope, safeMandates, safeRecharges, safeOffers);
    res.json(getFinanceStateForScope(scope));
  } catch (err) {
    console.error('Finance /sync error:', err);
    res.status(500).json({ error: 'Unable to save AutoPay, Recharge, and Offer records.' });
  }
});

app.put('/api/finance/autopay-settings', (req: Request, res: Response) => {
  try {
    const scope = resolveFinanceOwnerScope(req, res, true);
    const body = req.body as Partial<AutoPayNotificationSettings>;
    const daysNum = Number(body.daysBefore);
    if (!Number.isFinite(daysNum) || daysNum < 1 || daysNum > 60) {
      res.status(400).json({ error: 'Days before reminder must be between 1 and 60.' });
      return;
    }
    const saved = saveAutoPaySettingsForScope(scope, {
      preset:
        body.preset === '2' ||
        body.preset === '3' ||
        body.preset === '5' ||
        body.preset === '7' ||
        body.preset === 'custom'
          ? body.preset
          : 'custom',
      daysBefore: Math.round(daysNum),
    });
    res.json({ settings: saved });
  } catch (err) {
    console.error('Finance /autopay-settings error:', err);
    res.status(500).json({ error: 'Unable to update AutoPay reminder settings.' });
  }
});

app.post('/api/finance/reminders/dismiss', (req: Request, res: Response) => {
  try {
    const scope = resolveFinanceOwnerScope(req, res, true);
    const {
      dismissKey = '',
      reminderType = 'autopay',
      relatedRecordId = '',
      targetDate = '',
    } = req.body as {
      dismissKey?: string;
      reminderType?: 'autopay' | 'recharge';
      relatedRecordId?: string;
      targetDate?: string;
    };
    if (!dismissKey || typeof dismissKey !== 'string') {
      res.status(400).json({ error: 'dismissKey is required.' });
      return;
    }
    dismissFinanceReminderForScope({
      ownerScope: scope,
      dismissKey,
      reminderType: reminderType === 'recharge' ? 'recharge' : 'autopay',
      relatedRecordId: String(relatedRecordId),
      targetDate: String(targetDate),
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('Finance /reminders/dismiss error:', err);
    res.status(500).json({ error: 'Unable to dismiss reminder.' });
  }
});

app.post('/api/finance/reminders/restore', (req: Request, res: Response) => {
  try {
    const scope = resolveFinanceOwnerScope(req, res, true);
    const { dismissKey = '' } = req.body as { dismissKey?: string };
    if (!dismissKey || typeof dismissKey !== 'string' || !dismissKey.trim()) {
      res.status(400).json({ error: 'dismissKey is required.' });
      return;
    }
    restoreFinanceReminderForScope(scope, dismissKey.trim());
    res.json({ ok: true });
  } catch (err) {
    console.error('Finance /reminders/restore error:', err);
    res.status(500).json({ error: 'Unable to restore reminder.' });
  }
});

// ---------- Khaas Pal (Digital Invitation & Interactive Experiences) Routes ----------

app.get('/api/khaas-pal/invitations', (req: Request, res: Response) => {
  try {
    const scope = resolveFinanceOwnerScope(req, res, false);
    const invitations = listKhaasPalForScope(scope);
    res.json({ invitations });
  } catch (err) {
    console.error('Khaas Pal GET /invitations error:', err);
    res.status(500).json({ error: 'Unable to load Khaas Pal invitations.' });
  }
});

app.post('/api/khaas-pal/invitations', (req: Request, res: Response) => {
  try {
    const scope = resolveFinanceOwnerScope(req, res, true);
    const { invitation } = req.body as { invitation?: Record<string, unknown> };
    if (!invitation || typeof invitation !== 'object' || Array.isArray(invitation)) {
      res.status(400).json({ error: 'Invitation payload is required.' });
      return;
    }
    const saved = upsertKhaasPalForScope(scope, invitation);
    res.json({ invitation: saved });
  } catch (err) {
    console.error('Khaas Pal POST /invitations error:', err);
    res.status(500).json({ error: 'Unable to save Khaas Pal invitation.' });
  }
});

app.delete('/api/khaas-pal/invitations/:id', (req: Request, res: Response) => {
  try {
    const scope = resolveFinanceOwnerScope(req, res, false);
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Invitation ID is required.' });
      return;
    }
    const removed = deleteKhaasPalForScope(scope, id);
    res.json({ ok: true, removed });
  } catch (err) {
    console.error('Khaas Pal DELETE /invitations error:', err);
    res.status(500).json({ error: 'Unable to delete Khaas Pal invitation.' });
  }
});

app.get('/api/khaas-pal/shared/:shareCode', (req: Request, res: Response) => {
  try {
    const shareCode = String(req.params.shareCode || '').trim();
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(shareCode)) {
      res.status(400).json({ error: 'Invalid invitation share code.' });
      return;
    }
    const found =
      getSharedKhaasPalByCode(shareCode) ??
      DEMO_KHAAS_PAL_INVITATIONS.find((d) => d.shareCode === shareCode) ??
      null;
    if (!found) {
      res.status(404).json({ error: 'Invitation not found.' });
      return;
    }
    res.json({ invitation: found });
  } catch (err) {
    console.error('Khaas Pal GET /shared error:', err);
    res.status(500).json({ error: 'Unable to load shared invitation.' });
  }
});

app.post('/api/khaas-pal/shared/:shareCode/rsvp', (req: Request, res: Response) => {
  try {
    const shareCode = String(req.params.shareCode || '').trim();
    const { status } = req.body as { status?: string };
    if (
      status !== 'accepted' &&
      status !== 'maybe' &&
      status !== 'declined' &&
      status !== 'pending'
    ) {
      res.status(400).json({ error: 'Valid RSVP status is required.' });
      return;
    }
    const updated = respondSharedKhaasPalRsvp(shareCode, status);
    if (!updated) {
      const demo = DEMO_KHAAS_PAL_INVITATIONS.find((d) => d.shareCode === shareCode);
      if (demo) {
        res.json({
          invitation: {
            ...demo,
            rsvpStatus: status,
            rsvpRespondedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        });
        return;
      }
      res.status(404).json({ error: 'Invitation not found.' });
      return;
    }
    res.json({ invitation: updated });
  } catch (err) {
    console.error('Khaas Pal POST /shared/rsvp error:', err);
    res.status(500).json({ error: 'Unable to record RSVP response.' });
  }
});

app.post('/api/finance/parse-message', async (req: Request, res: Response) => {
  try {
    if (!enforceAiRateLimit(req, res, 'finance_parse', 30)) return;
    const {
      rawText = '',
      sender = 'Manual Message',
      dateIso = getLocalTodayIso(),
      channel = 'Manual',
    } = req.body as {
      rawText?: string;
      sender?: string;
      dateIso?: string;
      channel?: FinanceSourceChannel;
    };

    if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const safeText = rawText.trim().slice(0, 4000);
    const safeSender = String(sender || 'Manual Message').trim().slice(0, 120) || 'Manual Message';
    const safeDateIso = /^\d{4}-\d{2}-\d{2}$/.test(String(dateIso))
      ? String(dateIso)
      : getLocalTodayIso();

    const extracted = extractAutoPayAndRechargeRecords({
      messages: [],
      smsMode: 'disconnected',
      ingestedMessages: [
        {
          id: `parse-${Date.now()}`,
          rawText: safeText,
          sender: safeSender || 'SMS/Email Alert',
          dateIso: safeDateIso,
          channel,
          createdAt: new Date().toISOString(),
        },
      ],
    });

    if (extracted.autoPayMandates.length > 0) {
      res.json({
        detectedType: 'autopay',
        mandate: extracted.autoPayMandates[0],
        recharge: null,
        offer: null,
      });
      return;
    }

    if (extracted.mobileRecharges.length > 0) {
      res.json({
        detectedType: 'recharge',
        mandate: null,
        recharge: extracted.mobileRecharges[0],
        offer: null,
      });
      return;
    }

    const extractedOffers = extractPaymentOffers({
      messages: [],
      smsMode: 'disconnected',
      ingestedMessages: [
        {
          id: `parse-offer-${Date.now()}`,
          rawText: safeText,
          sender: safeSender || 'Payment App Alert',
          dateIso: safeDateIso,
          channel,
          createdAt: new Date().toISOString(),
        },
      ],
    });

    if (extractedOffers.length > 0) {
      res.json({
        detectedType: 'offer',
        mandate: null,
        recharge: null,
        offer: extractedOffers[0],
      });
      return;
    }

    // Optional AI-assisted extraction fallback when deterministic rules encounter unusual phrasing
    const ai = getGeminiClient();
    if (!ai) {
      res.json({ detectedType: 'none', mandate: null, recharge: null, offer: null });
      return;
    }

    const aiResponse = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Classify whether this SMS/Email is an AutoPay/mandate notification, a Mobile Recharge confirmation, or neither. NEVER invent amounts, dates, or validity days if missing.
Sender: ${safeSender}
Message Date (YYYY-MM-DD): ${safeDateIso}
Text: "${safeText}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedType: { type: Type.STRING, description: 'autopay | recharge | none' },
              serviceOrOperator: { type: Type.STRING },
              amount: { type: Type.NUMBER, nullable: true },
              mandateLimit: { type: Type.NUMBER, nullable: true },
              nextPaymentDate: { type: Type.STRING, nullable: true },
              paymentFrequency: { type: Type.STRING, nullable: true },
              paymentStatus: { type: Type.STRING, nullable: true },
              mandateStatus: { type: Type.STRING, nullable: true },
              validityDays: { type: Type.INTEGER, nullable: true },
              dataAllowance: { type: Type.STRING, nullable: true },
              callingBenefits: { type: Type.STRING, nullable: true },
            },
            required: ['detectedType', 'serviceOrOperator'],
          },
        },
      }),
      15000,
      'Finance message parse'
    );

    const parsed = JSON.parse((aiResponse.text ?? '{}').trim()) as Record<string, unknown>;
    if (parsed.detectedType === 'autopay') {
      const nowIso = new Date().toISOString();
      const mandate: AutoPayMandate = {
        id: `ap_ai_${Date.now()}`,
        serviceName: String(parsed.serviceOrOperator || sender || 'AutoPay Service'),
        amount: typeof parsed.amount === 'number' ? parsed.amount : null,
        mandateLimit: typeof parsed.mandateLimit === 'number' ? parsed.mandateLimit : null,
        activationDate: dateIso,
        nextPaymentDate: typeof parsed.nextPaymentDate === 'string' ? parsed.nextPaymentDate : null,
        lastPaymentDate: parsed.paymentStatus === 'completed' ? dateIso : null,
        paymentFrequency:
          typeof parsed.paymentFrequency === 'string' ? parsed.paymentFrequency : null,
        paymentStatus:
          parsed.paymentStatus === 'upcoming' ||
          parsed.paymentStatus === 'completed' ||
          parsed.paymentStatus === 'failed' ||
          parsed.paymentStatus === 'cancelled'
            ? parsed.paymentStatus
            : 'activated',
        mandateStatus:
          parsed.mandateStatus === 'cancelled' ||
          parsed.mandateStatus === 'paused' ||
          parsed.mandateStatus === 'expired'
            ? parsed.mandateStatus
            : 'active',
        paymentMethod: null,
        sourceFingerprint: `ai_${Date.now()}`,
        sourceChannel: channel,
        rawText: rawText.trim(),
        isDemo: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      res.json({ detectedType: 'autopay', mandate, recharge: null, offer: null });
      return;
    }

    res.json({ detectedType: 'none', mandate: null, recharge: null, offer: null });
  } catch (err) {
    console.error('Finance /parse-message error:', err);
    res.json({ detectedType: 'none', mandate: null, recharge: null, offer: null });
  }
});

function classifyGmailMessage(subject: string, from: string, snippet: string): string {
  const combined = `${subject} ${from} ${snippet}`.toLowerCase();
  if (/bank|sbi|hdfc|icici|axis|upi|debit|credit|account|transaction|pension/.test(combined)) {
    return 'Banking';
  }
  if (/bill|electricity|water|recharge|invoice|payment|due|uppcl|bescom|gas/.test(combined)) {
    return 'Bills';
  }
  if (/hospital|doctor|clinic|appointment|opd|lab|pharmacy|health|apollo|aiims/.test(combined)) {
    return 'Healthcare';
  }
  if (/gov|aadhaar|uidai|ration|pan|income tax|passport|kisan|municipal/.test(combined)) {
    return 'Government';
  }
  return 'Other';
}

class GmailUpstreamError extends Error {
  status: number;
  details?: string;
  code?: string;
  constructor(status: number, message: string, details?: string, code?: string) {
    super(message);
    this.name = 'GmailUpstreamError';
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

async function fetchGmailMessagesForToken(
  accessToken: string,
  sourceAccount?: { id: string; email: string }
) {
  const authHeader = `Bearer ${accessToken}`;
  const listRes = await fetchWithTimeout(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=12',
    { headers: { Authorization: authHeader } }
  );

  if (!listRes.ok) {
    const errText = await listRes.text().catch(() => '');
    throw new GmailUpstreamError(listRes.status, 'Failed to fetch Gmail list', errText);
  }

  const listJson = (await listRes.json()) as { messages?: Array<{ id: string }> };
  const messageRefs = listJson.messages ?? [];
  const tokenHash = hashBearerToken(authHeader);

  const detailed = await mapWithConcurrency(
    messageRefs.slice(0, 12),
    8,
    async (ref) => {
      const cacheKey = `${tokenHash}:msg_meta:${ref.id}`;
      let msgData = getCachedGmailPayload<{
        id: string;
        snippet?: string;
        payload?: { headers?: Array<{ name: string; value: string }> };
      }>(cacheKey);

      if (!msgData) {
        const msgRes = await fetchWithTimeout(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
          { headers: { Authorization: authHeader } }
        );
        if (!msgRes.ok) return null;
        msgData = (await msgRes.json()) as {
          id: string;
          snippet?: string;
          payload?: { headers?: Array<{ name: string; value: string }> };
        };
        setCachedGmailPayload(cacheKey, msgData);
      }
      const headers = msgData.payload?.headers ?? [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';

      const subject = getHeader('Subject') || '(No Subject)';
      const from = getHeader('From') || 'Gmail Sender';
      const dateRaw = getHeader('Date');
      const dateLabel = dateRaw
        ? new Date(dateRaw).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Recent Email';
      const snippet = msgData.snippet ?? '';
      const category = classifyGmailMessage(subject, from, snippet);
      const isUrgent = /due|urgent|overdue|alert|debited|appointment|otp/i.test(
        `${subject} ${snippet}`
      );

      return {
        id: sourceAccount ? `gmail-${sourceAccount.id}-${msgData.id}` : `gmail-${msgData.id}`,
        category,
        sender: from.replace(/<[^>]+>/g, '').trim() || from,
        channel: 'Gmail' as const,
        dateLabel,
        isToday: false,
        importance: isUrgent ? ('important' as const) : ('normal' as const),
        isDemo: false,
        title: subject,
        originalText: snippet || subject,
        simpleExplanation: {
          en: snippet || subject,
          hi: snippet || subject,
          hinglish: snippet || subject,
        },
        unread: true,
        sourceAccountId: sourceAccount?.id,
        sourceAccountEmail: sourceAccount?.email,
      };
    }
  );

  return detailed.filter((item): item is NonNullable<typeof item> => Boolean(item));
}

async function executeWithBackendGmailToken<T>(
  userId: string,
  accountId: string,
  runner: (accessToken: string, account: GmailAccountRow) => Promise<T>
): Promise<{ data: T; account: GmailAccountRow }> {
  let { accessToken, account } = await getValidGmailAccessToken(userId, accountId);
  try {
    const data = await runner(accessToken, account);
    return { data, account };
  } catch (err) {
    if (err instanceof GmailUpstreamError && err.status === 401) {
      const refreshed = await getValidGmailAccessToken(userId, accountId, {
        forceRefresh: true,
      });
      accessToken = refreshed.accessToken;
      account = refreshed.account;
      const data = await runner(accessToken, account);
      return { data, account };
    }
    throw err;
  }
}

// ---------- Authentication, Session, Google OAuth 2.0 & Mobile OTP Routes ----------

app.get('/api/auth/config-status', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(getAuthConfigStatus(req));
});

app.get('/api/auth/session', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(buildSessionPayload(req));
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  if (req.authContext) {
    revokeSessionByHash(req.authContext.session.id_hash);
    writeAuthAuditLog({
      userId: req.authContext.user.id,
      eventType: 'session_logout',
      success: true,
    });
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/google/url', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const rawPurpose = typeof req.query.purpose === 'string' ? req.query.purpose : 'connect_gmail';
  const purpose =
    rawPurpose === 'login' || rawPurpose === 'reconnect_gmail' ? rawPurpose : 'connect_gmail';
  const rememberMe = req.query.rememberMe !== 'false';
  const accountId =
    typeof req.query.accountId === 'string' && req.query.accountId.trim()
      ? req.query.accountId.trim()
      : null;
  let loginHint =
    typeof req.query.loginHint === 'string' && req.query.loginHint.trim()
      ? req.query.loginHint.trim()
      : null;

  if (accountId && req.authContext && !loginHint) {
    const existingAcc = getGmailAccountForUser(req.authContext.user.id, accountId);
    if (existingAcc) {
      loginHint = existingAcc.email;
    }
  }

  const scopeMode = req.query.scopeMode === 'modify' ? 'modify' : 'readonly';

  const result = buildGoogleAuthorizationUrl({
    req,
    purpose,
    rememberMe,
    expectedAccountId: accountId,
    loginHint,
    scopeMode,
  });

  if (result.ok === false) {
    res.status(result.status).json({
      code: result.code,
      error: result.error,
    });
    return;
  }

  res.json({ url: result.url });
});

app.get(['/api/auth/google/callback', '/api/auth/google/callback/'], async (req: Request, res: Response) => {
  await processGoogleOAuthCallback(req, res);
});

app.post('/api/auth/mobile/send-otp', async (req: Request, res: Response) => {
  await handleSendMobileOtp(req, res);
});

app.post('/api/auth/mobile/verify-otp', async (req: Request, res: Response) => {
  await handleVerifyMobileOtp(req, res);
});

app.delete('/api/auth/mobile', (req: Request, res: Response) => {
  handleDisconnectMobile(req, res);
});

app.get('/api/gmail/accounts', requireAuthenticatedSession, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const accounts = listGmailAccountsForUser(req.authContext!.user.id).map(
    serializeGmailAccountForClient
  );
  res.json({ accounts });
});

app.delete(
  '/api/gmail/accounts/:accountId',
  requireAuthenticatedSession,
  async (req: Request, res: Response) => {
    const accountId = String(req.params.accountId || '').trim();
    if (!accountId) {
      res.status(400).json({ error: 'Account ID is required.' });
      return;
    }
    const result = await disconnectGmailAccountForUser(req.authContext!.user.id, accountId);
    if (!result.removed) {
      res.status(404).json({ error: 'Connected Gmail account not found.' });
      return;
    }
    res.json({ ok: true, removed: true });
  }
);

app.post(
  '/api/gmail/accounts/:accountId/sync',
  requireAuthenticatedSession,
  async (req: Request, res: Response) => {
    const userId = req.authContext!.user.id;
    const accountId = String(req.params.accountId || '').trim();
    const tzOffsetRaw = Number(req.body?.tzOffset ?? req.query.tzOffset);
    const tzOffsetMinutes = Number.isFinite(tzOffsetRaw) ? tzOffsetRaw : -330;

    try {
      const { data, account } = await executeWithBackendGmailToken(
        userId,
        accountId,
        async (accessToken, accRow) => {
          const source = { id: accRow.id, email: accRow.email };
          const [messages, newsletters] = await Promise.all([
            fetchGmailMessagesForToken(accessToken, source),
            fetchGmailNewslettersForToken(accessToken, {
              tzOffsetMinutes,
              sourceAccount: source,
            }),
          ]);
          return { messages, newsletters };
        }
      );

      const updated = updateGmailAccountSyncStats({
        userId,
        accountId,
        emailCount: data.messages.length,
        newsletterCount: data.newsletters.length,
      });

      res.json({
        account: serializeGmailAccountForClient(updated ?? account),
        messages: data.messages,
        newsletters: data.newsletters,
      });
    } catch (err) {
      if (err instanceof BackendGmailTokenError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      if (err instanceof GmailUpstreamError) {
        console.warn('Gmail upstream sync error:', err.status, err.details?.slice(0, 200));
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('Backend Gmail sync error:', err);
      res.status(500).json({ error: 'Unable to sync Gmail account.' });
    }
  }
);

app.get(
  '/api/gmail/accounts/:accountId/messages',
  requireAuthenticatedSession,
  async (req: Request, res: Response) => {
    const userId = req.authContext!.user.id;
    const accountId = String(req.params.accountId || '').trim();
    try {
      const { data } = await executeWithBackendGmailToken(
        userId,
        accountId,
        async (accessToken, accRow) =>
          fetchGmailMessagesForToken(accessToken, { id: accRow.id, email: accRow.email })
      );
      updateGmailAccountSyncStats({
        userId,
        accountId,
        emailCount: data.length,
      });
      res.json({ messages: data });
    } catch (err) {
      if (err instanceof BackendGmailTokenError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      if (err instanceof GmailUpstreamError) {
        console.warn('Gmail upstream messages error:', err.status, err.details?.slice(0, 200));
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('Backend Gmail messages error:', err);
      res.status(500).json({ error: 'Unable to fetch Gmail messages.' });
    }
  }
);

app.get(
  '/api/gmail/accounts/:accountId/newsletters',
  requireAuthenticatedSession,
  async (req: Request, res: Response) => {
    const userId = req.authContext!.user.id;
    const accountId = String(req.params.accountId || '').trim();
    const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const tzOffsetMinutesRaw = Number(req.query.tzOffset);
    const tzOffsetMinutes = Number.isFinite(tzOffsetMinutesRaw) ? tzOffsetMinutesRaw : -330;

    try {
      const { data } = await executeWithBackendGmailToken(
        userId,
        accountId,
        async (accessToken, accRow) =>
          fetchGmailNewslettersForToken(accessToken, {
            rawDate,
            tzOffsetMinutes,
            sourceAccount: { id: accRow.id, email: accRow.email },
          })
      );
      if (!rawDate) {
        updateGmailAccountSyncStats({
          userId,
          accountId,
          newsletterCount: data.length,
        });
      }
      res.json({ newsletters: data });
    } catch (err) {
      if (err instanceof BackendGmailTokenError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      if (err instanceof GmailUpstreamError) {
        console.warn('Gmail upstream newsletters error:', err.status, err.details?.slice(0, 200));
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('Backend Gmail newsletters error:', err);
      res.status(500).json({ error: 'Unable to fetch Gmail newsletters.' });
    }
  }
);

app.get('/api/gmail/messages', async (req: Request, res: Response) => {
  try {
    const accountId = typeof req.query.accountId === 'string' ? req.query.accountId.trim() : '';
    if (accountId && req.authContext) {
      const { data } = await executeWithBackendGmailToken(
        req.authContext.user.id,
        accountId,
        async (accessToken, accRow) =>
          fetchGmailMessagesForToken(accessToken, { id: accRow.id, email: accRow.email })
      );
      res.json({ messages: data });
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google OAuth Bearer token or active session' });
      return;
    }

    const messages = await fetchGmailMessagesForToken(authHeader.slice('Bearer '.length).trim());
    res.json({ messages });
  } catch (err) {
    if (err instanceof BackendGmailTokenError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    if (err instanceof GmailUpstreamError) {
      console.warn('Gmail proxy upstream error:', err.status, err.details?.slice(0, 200));
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error('Gmail proxy error:', err);
    res.status(500).json({ error: 'Unable to reach Gmail API' });
  }
});

interface GmailHeader {
  name?: string;
  value?: string;
}

interface GmailPart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: {
    attachmentId?: string;
    size?: number;
    data?: string;
  };
  parts?: GmailPart[];
}

function decodeBase64UrlToUtf8(data?: string): string {
  if (!data) return '';
  try {
    const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4;
    const padded = pad ? base64 + '='.repeat(4 - pad) : base64;
    return Buffer.from(padded, 'base64').toString('utf8');
  } catch {
    return '';
  }
}

function decodeBase64UrlToStdBase64(data?: string): string {
  if (!data) return '';
  const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4;
  return pad ? base64 + '='.repeat(4 - pad) : base64;
}

function getHeaderVal(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  return headers.find((h) => (h.name ?? '').toLowerCase() === name.toLowerCase())?.value ?? '';
}

function parseSenderInfo(fromHeader: string): { senderName: string; senderEmail: string } {
  const emailMatch = fromHeader.match(/<([^>]+)>/);
  const senderEmail = (emailMatch?.[1] ?? (fromHeader.includes('@') ? fromHeader : '')).trim();
  const rawName = fromHeader.replace(/<[^>]+>/g, '').replace(/^["']|["']$/g, '').trim();
  const senderName = rawName || senderEmail.split('@')[0] || 'Newsletter';
  return { senderName, senderEmail };
}

function isLikelyNewsletter(params: {
  headers: GmailHeader[];
  labelIds: string[];
  subject: string;
  from: string;
  snippet: string;
}): boolean {
  const { headers, labelIds, subject, from, snippet } = params;
  const listUnsubscribe = getHeaderVal(headers, 'List-Unsubscribe');
  const listId = getHeaderVal(headers, 'List-Id');
  const precedence = getHeaderVal(headers, 'Precedence').toLowerCase();
  const xCampaign =
    getHeaderVal(headers, 'X-Campaign') ||
    getHeaderVal(headers, 'X-Campaign-ID') ||
    getHeaderVal(headers, 'X-MC-User') ||
    getHeaderVal(headers, 'X-SG-EID') ||
    getHeaderVal(headers, 'X-Mailgun-Variables');
  const inReplyTo = getHeaderVal(headers, 'In-Reply-To');

  const combined = `${subject} ${from} ${snippet}`.toLowerCase();

  // Exclude obvious banking OTP / UPI / bill-due alerts so personal utility alerts stay separate
  const isPersonalUtilityOrOtp =
    /\b(otp|one time password|cvv|debited|credited|upi ref|a\/c|acct|account balance|electricity bill due|appointment token)\b/i.test(
      combined
    ) && !listId;

  if (isPersonalUtilityOrOtp) {
    return false;
  }

  // Personal reply thread without mailing list headers
  if (inReplyTo && !listUnsubscribe && !listId) {
    return false;
  }

  if (listId || listUnsubscribe) {
    return true;
  }

  if (precedence === 'bulk' || precedence === 'list' || Boolean(xCampaign)) {
    return true;
  }

  if (
    labelIds.includes('CATEGORY_PROMOTIONS') ||
    labelIds.includes('CATEGORY_UPDATES') ||
    labelIds.includes('CATEGORY_FORUMS')
  ) {
    if (
      /newsletter|digest|edition|weekly|daily|briefing|issue\s*#?\d+|substack|beehiiv|medium|morning brew|finshots|the ken|dispatch|roundup|journal|bulletin|update/i.test(
        combined
      )
    ) {
      return true;
    }
  }

  if (
    /newsletter|daily digest|weekly digest|morning brief|edition|substack\.com|beehiiv\.com|buttondown\.email|revue\.email|mailchi\.mp|medium\.com/i.test(
      combined
    )
  ) {
    return true;
  }

  return false;
}

function collectMimeParts(
  part: GmailPart | undefined,
  acc: {
    htmlParts: string[];
    textParts: string[];
    inlineParts: Array<{ cid: string; mimeType: string; data?: string; attachmentId?: string }>;
  }
) {
  if (!part) return;
  const mime = (part.mimeType ?? '').toLowerCase();

  if (mime === 'text/html' && part.body?.data) {
    acc.htmlParts.push(decodeBase64UrlToUtf8(part.body.data));
  } else if (mime === 'text/plain' && part.body?.data) {
    acc.textParts.push(decodeBase64UrlToUtf8(part.body.data));
  } else if (mime.startsWith('image/')) {
    const rawCid = getHeaderVal(part.headers, 'Content-ID');
    const cid = rawCid.replace(/^<|>$/g, '').trim();
    if (cid && (part.body?.data || part.body?.attachmentId)) {
      acc.inlineParts.push({
        cid,
        mimeType: mime,
        data: part.body?.data,
        attachmentId: part.body?.attachmentId,
      });
    }
  }

  if (Array.isArray(part.parts)) {
    for (const child of part.parts) {
      collectMimeParts(child, acc);
    }
  }
}

function extractThumbnailUrl(htmlBody: string): string | undefined {
  if (!htmlBody) return undefined;
  const imgMatches = [...htmlBody.matchAll(/<img\b[^>]*>/gi)];
  for (const match of imgMatches) {
    const tag = match[0];
    const srcMatch = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch) continue;
    const src = srcMatch[1].trim();
    if (!src) continue;
    const isValidScheme =
      src.startsWith('https://') ||
      src.startsWith('http://') ||
      /^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(src);
    if (!isValidScheme) continue;

    // Skip common 1x1 tracking pixels / tiny icons
    const widthMatch = tag.match(/\bwidth\s*=\s*["']?(\d+)/i);
    const heightMatch = tag.match(/\bheight\s*=\s*["']?(\d+)/i);
    const w = widthMatch ? Number(widthMatch[1]) : null;
    const h = heightMatch ? Number(heightMatch[1]) : null;
    if ((w !== null && w <= 24) || (h !== null && h <= 24)) continue;
    if (/track|pixel|open\.gif|spacer|beacon|1x1/i.test(src)) continue;

    return src;
  }
  return undefined;
}

function formatDatePartsWithOffset(
  timestampMs: number,
  tzOffsetMinutes: number
): { dateKey: string; dateLabel: string; timeLabel: string; receivedAtIso: string } {
  const receivedAtIso = new Date(timestampMs).toISOString();
  // tzOffsetMinutes follows Date.prototype.getTimezoneOffset() (UTC - local, e.g. -330 for IST)
  const localShifted = new Date(timestampMs - tzOffsetMinutes * 60_000);
  const year = localShifted.getUTCFullYear();
  const month = String(localShifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(localShifted.getUTCDate()).padStart(2, '0');
  const dateKey = `${year}-${month}-${day}`;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateLabel = `${localShifted.getUTCDate()} ${months[localShifted.getUTCMonth()]} ${year}`;
  const hours24 = localShifted.getUTCHours();
  const mins = String(localShifted.getUTCMinutes()).padStart(2, '0');
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const timeLabel = `${hours12}:${mins} ${ampm}`;

  return { dateKey, dateLabel, timeLabel, receivedAtIso };
}

async function fetchGmailNewslettersForToken(
  accessToken: string,
  options: {
    rawDate?: string;
    tzOffsetMinutes?: number;
    sourceAccount?: { id: string; email: string };
  }
) {
  const authHeader = `Bearer ${accessToken}`;
  const rawDate = (options.rawDate || '').trim();
  const tzOffsetMinutes =
    typeof options.tzOffsetMinutes === 'number' && Number.isFinite(options.tzOffsetMinutes)
      ? options.tzOffsetMinutes
      : -330;

  let gmailQuery = '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const [y, m, d] = rawDate.split('-').map(Number);
    const startUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0) + tzOffsetMinutes * 60_000;
    const endUtcMs = startUtcMs + 24 * 60 * 60 * 1000;
    const afterSec = Math.floor(startUtcMs / 1000);
    const beforeSec = Math.ceil(endUtcMs / 1000);
    gmailQuery = `after:${afterSec} before:${beforeSec}`;
  }

  const listUrl = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  listUrl.searchParams.set('maxResults', '40');
  if (gmailQuery) {
    listUrl.searchParams.set('q', gmailQuery);
  }

  const listRes = await fetchWithTimeout(listUrl.toString(), {
    headers: { Authorization: authHeader },
  });

  if (!listRes.ok) {
    const errText = await listRes.text().catch(() => '');
    throw new GmailUpstreamError(listRes.status, 'Failed to fetch Gmail list', errText);
  }

  const listJson = (await listRes.json()) as { messages?: Array<{ id: string }> };
  const messageRefs = listJson.messages ?? [];
  const tokenHash = hashBearerToken(authHeader);

  // Step 1: Lightweight metadata scan (bounded concurrency + cache) to filter newsletters & date before fetching full MIME payloads
  const metadataResults = await mapWithConcurrency(
    messageRefs.slice(0, 40),
    8,
    async (ref) => {
      const cacheKey = `${tokenHash}:nl_meta:${ref.id}`;
      type MetaPayload = {
        id: string;
        labelIds?: string[];
        snippet?: string;
        internalDate?: string;
        payload?: { headers?: GmailHeader[] };
      };
      let metaData = getCachedGmailPayload<MetaPayload>(cacheKey);

      if (!metaData) {
        const metaUrl = new URL(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}`
        );
        metaUrl.searchParams.set('format', 'metadata');
        for (const h of [
          'Subject',
          'From',
          'Date',
          'List-Unsubscribe',
          'List-Id',
          'Precedence',
          'X-Campaign',
          'X-Campaign-ID',
          'X-MC-User',
          'X-SG-EID',
          'X-Mailgun-Variables',
          'In-Reply-To',
        ]) {
          metaUrl.searchParams.append('metadataHeaders', h);
        }

        const metaRes = await fetchWithTimeout(metaUrl.toString(), {
          headers: { Authorization: authHeader },
        });
        if (!metaRes.ok) return null;
        metaData = (await metaRes.json()) as MetaPayload;
        setCachedGmailPayload(cacheKey, metaData);
      }

      const headers = metaData.payload?.headers ?? [];
      const subject = getHeaderVal(headers, 'Subject') || '(No Subject)';
      const from = getHeaderVal(headers, 'From') || '';
      const snippet = metaData.snippet ?? '';

      if (
        !isLikelyNewsletter({
          headers,
          labelIds: metaData.labelIds ?? [],
          subject,
          from,
          snippet,
        })
      ) {
        return null;
      }

      // Pre-filter requested date using metadata timestamp before paying for format=full
      if (rawDate) {
        const dateHeader = getHeaderVal(headers, 'Date');
        const parsedHeaderMs = dateHeader ? Date.parse(dateHeader) : NaN;
        const internalMs = metaData.internalDate ? Number(metaData.internalDate) : NaN;
        const metaTimestampMs = Number.isFinite(internalMs)
          ? internalMs
          : Number.isFinite(parsedHeaderMs)
            ? parsedHeaderMs
            : NaN;
        if (Number.isFinite(metaTimestampMs)) {
          const { dateKey: metaDateKey } = formatDatePartsWithOffset(
            metaTimestampMs,
            tzOffsetMinutes
          );
          if (metaDateKey !== rawDate) {
            return null;
          }
        }
      }

      return metaData.id;
    }
  );

  const newsletterIds = metadataResults.filter((id): id is string => Boolean(id)).slice(0, 25);

  // Step 2: Fetch full content (bounded concurrency + cache + parallel inline cid attachments)
  const newsletters = await mapWithConcurrency(
    newsletterIds,
    6,
    async (msgId) => {
      const cacheKey = `${tokenHash}:nl_full:${msgId}`;
      type FullPayload = {
        id: string;
        snippet?: string;
        internalDate?: string;
        payload?: GmailPart;
      };
      let fullData = getCachedGmailPayload<FullPayload>(cacheKey);

      if (!fullData) {
        const fullRes = await fetchWithTimeout(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(msgId)}?format=full`,
          { headers: { Authorization: authHeader } }
        );
        if (!fullRes.ok) return null;
        fullData = (await fullRes.json()) as FullPayload;
        setCachedGmailPayload(cacheKey, fullData);
      }

      const headers = fullData.payload?.headers ?? [];
      const subject = getHeaderVal(headers, 'Subject') || '(Untitled Newsletter)';
      const fromRaw = getHeaderVal(headers, 'From') || 'Newsletter';
      const { senderName, senderEmail } = parseSenderInfo(fromRaw);

      const dateHeader = getHeaderVal(headers, 'Date');
      const parsedHeaderMs = dateHeader ? Date.parse(dateHeader) : NaN;
      const internalMs = fullData.internalDate ? Number(fullData.internalDate) : NaN;
      const timestampMs = Number.isFinite(internalMs)
        ? internalMs
        : Number.isFinite(parsedHeaderMs)
          ? parsedHeaderMs
          : Date.now();

      const { dateKey, dateLabel, timeLabel, receivedAtIso } = formatDatePartsWithOffset(
        timestampMs,
        tzOffsetMinutes
      );

      // Verify exact local date match
      if (rawDate && dateKey !== rawDate) {
        return null;
      }

      const collected = {
        htmlParts: [] as string[],
        textParts: [] as string[],
        inlineParts: [] as Array<{
          cid: string;
          mimeType: string;
          data?: string;
          attachmentId?: string;
        }>,
      };
      collectMimeParts(fullData.payload, collected);

      let htmlBody = collected.htmlParts.join('\n').trim();
      const textBody = collected.textParts.join('\n').trim();

      // Resolve up to 6 inline cid: images concurrently
      if (htmlBody && collected.inlineParts.length > 0) {
        const resolvedInlines = await Promise.all(
          collected.inlineParts.slice(0, 6).map(async (inline) => {
            let base64Std = inline.data ? decodeBase64UrlToStdBase64(inline.data) : '';
            if (!base64Std && inline.attachmentId) {
              try {
                const attRes = await fetchWithTimeout(
                  `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(msgId)}/attachments/${encodeURIComponent(inline.attachmentId)}`,
                  { headers: { Authorization: authHeader } }
                );
                if (attRes.ok) {
                  const attJson = (await attRes.json()) as { data?: string; size?: number };
                  if (attJson.data && (!attJson.size || attJson.size <= 524_288)) {
                    base64Std = decodeBase64UrlToStdBase64(attJson.data);
                  }
                }
              } catch {
                // Skip failing inline attachment cleanly
              }
            }
            if (base64Std && /^image\/(png|jpeg|jpg|gif|webp)$/i.test(inline.mimeType)) {
              return {
                cid: inline.cid,
                dataUri: `data:${inline.mimeType};base64,${base64Std}`,
              };
            }
            return null;
          })
        );

        for (const item of resolvedInlines) {
          if (!item) continue;
          const escapedCid = item.cid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          htmlBody = htmlBody.replace(new RegExp(`cid:${escapedCid}`, 'gi'), item.dataUri);
        }
      }

      const thumbnailUrl = extractThumbnailUrl(htmlBody);
      const cleanSnippet = (fullData.snippet ?? textBody.slice(0, 200)).replace(/\s+/g, ' ').trim();

      return {
        id: options.sourceAccount
          ? `nl-${options.sourceAccount.id}-${fullData.id}`
          : `nl-${fullData.id}`,
        subject,
        senderName,
        senderEmail,
        receivedAtIso,
        dateKey,
        dateLabel,
        timeLabel,
        snippet: cleanSnippet,
        thumbnailUrl,
        htmlBody: htmlBody || undefined,
        textBody: textBody || undefined,
        sourceType: 'gmail' as const,
        sourceAccountId: options.sourceAccount?.id,
        sourceAccountEmail: options.sourceAccount?.email,
      };
    }
  );

  return newsletters.filter((item): item is NonNullable<typeof item> => Boolean(item));
}

app.get('/api/gmail/newsletters', async (req: Request, res: Response) => {
  try {
    const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const tzOffsetMinutesRaw = Number(req.query.tzOffset);
    const tzOffsetMinutes = Number.isFinite(tzOffsetMinutesRaw) ? tzOffsetMinutesRaw : -330;
    const accountId = typeof req.query.accountId === 'string' ? req.query.accountId.trim() : '';

    if (accountId && req.authContext) {
      const { data } = await executeWithBackendGmailToken(
        req.authContext.user.id,
        accountId,
        async (accessToken, accRow) =>
          fetchGmailNewslettersForToken(accessToken, {
            rawDate,
            tzOffsetMinutes,
            sourceAccount: { id: accRow.id, email: accRow.email },
          })
      );
      res.json({ newsletters: data });
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google OAuth Bearer token or active session' });
      return;
    }

    const newsletters = await fetchGmailNewslettersForToken(
      authHeader.slice('Bearer '.length).trim(),
      { rawDate, tzOffsetMinutes }
    );

    res.json({ newsletters });
  } catch (err) {
    if (err instanceof BackendGmailTokenError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    if (err instanceof GmailUpstreamError) {
      console.warn('Gmail newsletters upstream error:', err.status, err.details?.slice(0, 200));
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error('Gmail newsletters error:', err);
    res.status(500).json({ error: 'Unable to fetch newsletters from Gmail API' });
  }
});

// ---------- Full Gmail Inbox Management APIs (List, Detail, Classify, Trash) ----------

const gmailAiCategoryCache = new Map<string, { category: GmailEmailCategory; expiresAt: number }>();

function getCachedAiEmailCategory(gmailMessageId: string): GmailEmailCategory | null {
  const entry = gmailAiCategoryCache.get(gmailMessageId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    gmailAiCategoryCache.delete(gmailMessageId);
    return null;
  }
  return entry.category;
}

function setCachedAiEmailCategory(gmailMessageId: string, category: GmailEmailCategory): void {
  if (gmailAiCategoryCache.size >= 500) {
    const oldest = gmailAiCategoryCache.keys().next().value;
    if (oldest !== undefined) gmailAiCategoryCache.delete(oldest);
  }
  gmailAiCategoryCache.set(gmailMessageId, {
    category,
    expiresAt: Date.now() + 30 * 60 * 1000,
  });
}

function collectInboxMimeParts(
  part: GmailPart | undefined,
  acc: {
    htmlParts: string[];
    textParts: string[];
    inlineParts: Array<{ cid: string; mimeType: string; data?: string; attachmentId?: string }>;
    attachments: GmailEmailAttachment[];
  }
) {
  if (!part) return;
  const mime = (part.mimeType ?? '').toLowerCase();
  const filename = (part.filename ?? '').trim();
  const disposition = getHeaderVal(part.headers, 'Content-Disposition').toLowerCase();
  const isAttachmentDisposition = disposition.startsWith('attachment');

  if (filename && (isAttachmentDisposition || part.body?.attachmentId || (!mime.startsWith('text/')))) {
    // Do not include pure inline CID images as downloadable attachments unless explicitly marked as attachment
    const hasCid = Boolean(getHeaderVal(part.headers, 'Content-ID'));
    if (!hasCid || isAttachmentDisposition) {
      acc.attachments.push({
        filename,
        mimeType: mime || 'application/octet-stream',
        sizeBytes: typeof part.body?.size === 'number' ? part.body.size : 0,
        attachmentId: part.body?.attachmentId,
      });
    }
  }

  if (mime === 'text/html' && part.body?.data && !isAttachmentDisposition) {
    acc.htmlParts.push(decodeBase64UrlToUtf8(part.body.data));
  } else if (mime === 'text/plain' && part.body?.data && !isAttachmentDisposition) {
    acc.textParts.push(decodeBase64UrlToUtf8(part.body.data));
  } else if (mime.startsWith('image/')) {
    const rawCid = getHeaderVal(part.headers, 'Content-ID');
    const cid = rawCid.replace(/^<|>$/g, '').trim();
    if (cid && (part.body?.data || part.body?.attachmentId)) {
      acc.inlineParts.push({
        cid,
        mimeType: mime,
        data: part.body?.data,
        attachmentId: part.body?.attachmentId,
      });
    }
  }

  if (Array.isArray(part.parts)) {
    for (const child of part.parts) {
      collectInboxMimeParts(child, acc);
    }
  }
}

interface GmailFullMessagePayload {
  id: string;
  threadId?: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart;
}

async function parseGmailFullMessageToEmailItem(
  fullData: GmailFullMessagePayload,
  authHeader: string,
  options: {
    tzOffsetMinutes: number;
    sourceAccount?: { id: string; email: string };
  }
): Promise<GmailEmailItem> {
  const headers = fullData.payload?.headers ?? [];
  const subject = getHeaderVal(headers, 'Subject') || '(No Subject)';
  const fromRaw = getHeaderVal(headers, 'From') || 'Unknown Sender';
  const toRecipients = getHeaderVal(headers, 'To') || options.sourceAccount?.email || '';
  const ccRecipients = getHeaderVal(headers, 'Cc') || undefined;
  const listUnsubscribe = getHeaderVal(headers, 'List-Unsubscribe') || undefined;
  const { senderName, senderEmail } = parseSenderInfo(fromRaw);

  const dateHeader = getHeaderVal(headers, 'Date');
  const parsedHeaderMs = dateHeader ? Date.parse(dateHeader) : NaN;
  const internalMs = fullData.internalDate ? Number(fullData.internalDate) : NaN;
  const timestampMs = Number.isFinite(internalMs)
    ? internalMs
    : Number.isFinite(parsedHeaderMs)
      ? parsedHeaderMs
      : Date.now();

  const { dateKey, dateLabel, timeLabel, receivedAtIso } = formatDatePartsWithOffset(
    timestampMs,
    options.tzOffsetMinutes
  );

  const collected = {
    htmlParts: [] as string[],
    textParts: [] as string[],
    inlineParts: [] as Array<{ cid: string; mimeType: string; data?: string; attachmentId?: string }>,
    attachments: [] as GmailEmailAttachment[],
  };
  collectInboxMimeParts(fullData.payload, collected);

  let htmlBody = collected.htmlParts.join('\n').trim();
  const textBody = collected.textParts.join('\n').trim();

  if (htmlBody && collected.inlineParts.length > 0) {
    const resolvedInlines = await Promise.all(
      collected.inlineParts.slice(0, 6).map(async (inline) => {
        let base64Std = inline.data ? decodeBase64UrlToStdBase64(inline.data) : '';
        if (!base64Std && inline.attachmentId) {
          try {
            const attRes = await fetchWithTimeout(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(fullData.id)}/attachments/${encodeURIComponent(inline.attachmentId)}`,
              { headers: { Authorization: authHeader } }
            );
            if (attRes.ok) {
              const attJson = (await attRes.json()) as { data?: string; size?: number };
              if (attJson.data && (!attJson.size || attJson.size <= 524_288)) {
                base64Std = decodeBase64UrlToStdBase64(attJson.data);
              }
            }
          } catch {
            // Skip failing inline image cleanly
          }
        }
        if (base64Std && /^image\/(png|jpeg|jpg|gif|webp)$/i.test(inline.mimeType)) {
          return {
            cid: inline.cid,
            dataUri: `data:${inline.mimeType};base64,${base64Std}`,
          };
        }
        return null;
      })
    );

    for (const item of resolvedInlines) {
      if (!item) continue;
      const escapedCid = item.cid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      htmlBody = htmlBody.replace(new RegExp(`cid:${escapedCid}`, 'gi'), item.dataUri);
    }
  }

  const labelIds = Array.isArray(fullData.labelIds) ? fullData.labelIds : [];
  const isUnread = labelIds.includes('UNREAD');
  const cleanSnippet = (fullData.snippet ?? textBody.slice(0, 220)).replace(/\s+/g, ' ').trim();

  const cachedAiCat = getCachedAiEmailCategory(fullData.id);
  const category =
    cachedAiCat ??
    classifyGmailEmailDeterministic({
      subject,
      senderName: senderName || fromRaw,
      senderEmail,
      snippet: cleanSnippet,
      textBody,
      labelIds,
      listUnsubscribe,
    });

  const extractedInfo = extractGmailHighlights({
    subject,
    snippet: cleanSnippet,
    textBody,
    attachments: collected.attachments,
  });

  const accountId = options.sourceAccount?.id ?? 'default';
  const accountEmail = options.sourceAccount?.email ?? toRecipients;

  return {
    id: `gm_inbox_${accountId}_${fullData.id}`,
    gmailMessageId: fullData.id,
    threadId: fullData.threadId,
    accountId,
    accountEmail,
    senderName: senderName || senderEmail || 'Gmail Sender',
    senderEmail,
    toRecipients,
    ccRecipients,
    subject,
    snippet: cleanSnippet,
    textBody: textBody || undefined,
    htmlBody: htmlBody || undefined,
    receivedAtIso,
    receivedAtMs: timestampMs,
    dateKey,
    dateLabel,
    timeLabel,
    category,
    isUnread,
    hasAttachments: collected.attachments.length > 0,
    attachments: collected.attachments,
    extractedInfo,
    labelIds,
    isDemo: false,
  };
}

async function fetchGmailInboxPageForToken(
  accessToken: string,
  options: {
    pageToken?: string;
    maxResults?: number;
    q?: string;
    tzOffsetMinutes?: number;
    sourceAccount?: { id: string; email: string };
  }
): Promise<GmailInboxPageResult> {
  const authHeader = `Bearer ${accessToken}`;
  const tzOffsetMinutes =
    typeof options.tzOffsetMinutes === 'number' && Number.isFinite(options.tzOffsetMinutes)
      ? options.tzOffsetMinutes
      : -330;
  const maxResults = Math.min(40, Math.max(5, Number(options.maxResults) || 25));

  const listUrl = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  listUrl.searchParams.set('maxResults', String(maxResults));
  listUrl.searchParams.set('includeSpamTrash', 'false');
  if (options.pageToken) {
    listUrl.searchParams.set('pageToken', options.pageToken);
  }
  if (options.q && options.q.trim()) {
    listUrl.searchParams.set('q', options.q.trim().slice(0, 200));
  }

  const listRes = await fetchWithTimeout(listUrl.toString(), {
    headers: { Authorization: authHeader },
  });

  if (!listRes.ok) {
    const errText = await listRes.text().catch(() => '');
    throw new GmailUpstreamError(listRes.status, 'Failed to fetch Gmail inbox list', errText);
  }

  const listJson = (await listRes.json()) as {
    messages?: Array<{ id: string }>;
    nextPageToken?: string;
    resultSizeEstimate?: number;
  };
  const refs = listJson.messages ?? [];
  const tokenHash = hashBearerToken(authHeader);

  const emails = await mapWithConcurrency(refs, 6, async (ref) => {
    const cacheKey = `${tokenHash}:inbox_full:${ref.id}`;
    let fullData = getCachedGmailPayload<GmailFullMessagePayload>(cacheKey);
    if (!fullData) {
      const fullRes = await fetchWithTimeout(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
        { headers: { Authorization: authHeader } }
      );
      if (!fullRes.ok) return null;
      fullData = (await fullRes.json()) as GmailFullMessagePayload;
      setCachedGmailPayload(cacheKey, fullData);
    }

    return parseGmailFullMessageToEmailItem(fullData, authHeader, {
      tzOffsetMinutes,
      sourceAccount: options.sourceAccount,
    });
  });

  return {
    emails: emails.filter((e): e is GmailEmailItem => Boolean(e)),
    nextPageToken: listJson.nextPageToken ?? null,
    resultSizeEstimate: listJson.resultSizeEstimate,
  };
}

async function fetchGmailInboxEmailDetailForToken(
  accessToken: string,
  gmailMessageId: string,
  options: {
    tzOffsetMinutes?: number;
    sourceAccount?: { id: string; email: string };
  }
): Promise<GmailEmailItem> {
  const authHeader = `Bearer ${accessToken}`;
  const tzOffsetMinutes =
    typeof options.tzOffsetMinutes === 'number' && Number.isFinite(options.tzOffsetMinutes)
      ? options.tzOffsetMinutes
      : -330;
  const tokenHash = hashBearerToken(authHeader);
  const cacheKey = `${tokenHash}:inbox_full:${gmailMessageId}`;

  let fullData = getCachedGmailPayload<GmailFullMessagePayload>(cacheKey);
  if (!fullData) {
    const fullRes = await fetchWithTimeout(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(gmailMessageId)}?format=full`,
      { headers: { Authorization: authHeader } }
    );
    if (!fullRes.ok) {
      const errText = await fullRes.text().catch(() => '');
      throw new GmailUpstreamError(fullRes.status, 'Failed to fetch email details', errText);
    }
    fullData = (await fullRes.json()) as GmailFullMessagePayload;
    setCachedGmailPayload(cacheKey, fullData);
  }

  return parseGmailFullMessageToEmailItem(fullData, authHeader, {
    tzOffsetMinutes,
    sourceAccount: options.sourceAccount,
  });
}

async function trashGmailMessageForToken(
  accessToken: string,
  gmailMessageId: string
): Promise<{ trashed: true; gmailMessageId: string }> {
  const authHeader = `Bearer ${accessToken}`;
  const trashRes = await fetchWithTimeout(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(gmailMessageId)}/trash`,
    {
      method: 'POST',
      headers: { Authorization: authHeader },
    }
  );

  if (!trashRes.ok) {
    const errText = await trashRes.text().catch(() => '');
    const lower = errText.toLowerCase();
    if (
      trashRes.status === 403 &&
      (lower.includes('insufficient') ||
        lower.includes('permission') ||
        lower.includes('scope'))
    ) {
      throw new GmailUpstreamError(
        403,
        'Delete permission has not been granted for this Gmail account yet. Grant Gmail modify permission to delete emails.',
        errText,
        'INSUFFICIENT_SCOPE'
      );
    }
    throw new GmailUpstreamError(
      trashRes.status,
      'Could not delete this email from Gmail. Please try again.',
      errText
    );
  }

  const tokenHash = hashBearerToken(authHeader);
  gmailMessageCache.delete(`${tokenHash}:inbox_full:${gmailMessageId}`);
  gmailMessageCache.delete(`${tokenHash}:msg_meta:${gmailMessageId}`);
  gmailMessageCache.delete(`${tokenHash}:nl_meta:${gmailMessageId}`);
  gmailMessageCache.delete(`${tokenHash}:nl_full:${gmailMessageId}`);

  return { trashed: true, gmailMessageId };
}

app.get(
  '/api/gmail/accounts/:accountId/inbox',
  requireAuthenticatedSession,
  async (req: Request, res: Response) => {
    const userId = req.authContext!.user.id;
    const accountId = String(req.params.accountId || '').trim();
    const pageToken = typeof req.query.pageToken === 'string' ? req.query.pageToken.trim() : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const maxResults = Number(req.query.maxResults) || 25;
    const tzOffsetRaw = Number(req.query.tzOffset);
    const tzOffsetMinutes = Number.isFinite(tzOffsetRaw) ? tzOffsetRaw : -330;

    try {
      const { data } = await executeWithBackendGmailToken(
        userId,
        accountId,
        async (accessToken, accRow) =>
          fetchGmailInboxPageForToken(accessToken, {
            pageToken,
            maxResults,
            q,
            tzOffsetMinutes,
            sourceAccount: { id: accRow.id, email: accRow.email },
          })
      );
      res.json(data);
    } catch (err) {
      if (err instanceof BackendGmailTokenError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      if (err instanceof GmailUpstreamError) {
        console.warn('Backend Gmail inbox upstream error:', err.status, err.details?.slice(0, 200));
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      console.error('Backend Gmail inbox error:', err);
      res.status(500).json({ error: 'Unable to fetch Gmail inbox.' });
    }
  }
);

app.get(
  '/api/gmail/accounts/:accountId/inbox/:messageId',
  requireAuthenticatedSession,
  async (req: Request, res: Response) => {
    const userId = req.authContext!.user.id;
    const accountId = String(req.params.accountId || '').trim();
    const messageId = String(req.params.messageId || '').trim();
    const tzOffsetRaw = Number(req.query.tzOffset);
    const tzOffsetMinutes = Number.isFinite(tzOffsetRaw) ? tzOffsetRaw : -330;

    if (!messageId || !/^[a-zA-Z0-9_-]{4,128}$/.test(messageId)) {
      res.status(400).json({ error: 'Invalid Gmail message ID.' });
      return;
    }

    try {
      const { data } = await executeWithBackendGmailToken(
        userId,
        accountId,
        async (accessToken, accRow) =>
          fetchGmailInboxEmailDetailForToken(accessToken, messageId, {
            tzOffsetMinutes,
            sourceAccount: { id: accRow.id, email: accRow.email },
          })
      );
      res.json({ email: data });
    } catch (err) {
      if (err instanceof BackendGmailTokenError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      if (err instanceof GmailUpstreamError) {
        console.warn('Backend Gmail detail upstream error:', err.status, err.details?.slice(0, 200));
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      console.error('Backend Gmail detail error:', err);
      res.status(500).json({ error: 'Unable to fetch Gmail email details.' });
    }
  }
);

app.post(
  '/api/gmail/accounts/:accountId/inbox/:messageId/trash',
  requireAuthenticatedSession,
  async (req: Request, res: Response) => {
    const userId = req.authContext!.user.id;
    const accountId = String(req.params.accountId || '').trim();
    const messageId = String(req.params.messageId || '').trim();

    if (!messageId || !/^[a-zA-Z0-9_-]{4,128}$/.test(messageId)) {
      res.status(400).json({ error: 'Invalid Gmail message ID.' });
      return;
    }

    try {
      const { data } = await executeWithBackendGmailToken(
        userId,
        accountId,
        async (accessToken) => trashGmailMessageForToken(accessToken, messageId)
      );
      res.json(data);
    } catch (err) {
      if (err instanceof BackendGmailTokenError) {
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      if (err instanceof GmailUpstreamError) {
        console.warn('Backend Gmail trash upstream error:', err.status, err.details?.slice(0, 200));
        res.status(err.status).json({ code: err.code, error: err.message });
        return;
      }
      console.error('Backend Gmail trash error:', err);
      res.status(500).json({ error: 'Unable to delete email from Gmail.' });
    }
  }
);

app.get('/api/gmail/inbox', async (req: Request, res: Response) => {
  try {
    const pageToken = typeof req.query.pageToken === 'string' ? req.query.pageToken.trim() : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const maxResults = Number(req.query.maxResults) || 25;
    const tzOffsetRaw = Number(req.query.tzOffset);
    const tzOffsetMinutes = Number.isFinite(tzOffsetRaw) ? tzOffsetRaw : -330;
    const accountId = typeof req.query.accountId === 'string' ? req.query.accountId.trim() : '';

    if (accountId && req.authContext) {
      const { data } = await executeWithBackendGmailToken(
        req.authContext.user.id,
        accountId,
        async (accessToken, accRow) =>
          fetchGmailInboxPageForToken(accessToken, {
            pageToken,
            maxResults,
            q,
            tzOffsetMinutes,
            sourceAccount: { id: accRow.id, email: accRow.email },
          })
      );
      res.json(data);
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google OAuth Bearer token or active session' });
      return;
    }

    const data = await fetchGmailInboxPageForToken(authHeader.slice('Bearer '.length).trim(), {
      pageToken,
      maxResults,
      q,
      tzOffsetMinutes,
    });
    res.json(data);
  } catch (err) {
    if (err instanceof BackendGmailTokenError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    if (err instanceof GmailUpstreamError) {
      console.warn('Gmail inbox upstream error:', err.status, err.details?.slice(0, 200));
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    console.error('Gmail inbox error:', err);
    res.status(500).json({ error: 'Unable to fetch inbox from Gmail API' });
  }
});

app.get('/api/gmail/inbox/:messageId', async (req: Request, res: Response) => {
  try {
    const messageId = String(req.params.messageId || '').trim();
    const tzOffsetRaw = Number(req.query.tzOffset);
    const tzOffsetMinutes = Number.isFinite(tzOffsetRaw) ? tzOffsetRaw : -330;
    if (!messageId || !/^[a-zA-Z0-9_-]{4,128}$/.test(messageId)) {
      res.status(400).json({ error: 'Invalid Gmail message ID.' });
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google OAuth Bearer token' });
      return;
    }

    const email = await fetchGmailInboxEmailDetailForToken(
      authHeader.slice('Bearer '.length).trim(),
      messageId,
      { tzOffsetMinutes }
    );
    res.json({ email });
  } catch (err) {
    if (err instanceof GmailUpstreamError) {
      console.warn('Gmail detail upstream error:', err.status, err.details?.slice(0, 200));
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    console.error('Gmail detail error:', err);
    res.status(500).json({ error: 'Unable to fetch email detail from Gmail API' });
  }
});

app.post('/api/gmail/inbox/:messageId/trash', async (req: Request, res: Response) => {
  try {
    const messageId = String(req.params.messageId || '').trim();
    if (!messageId || !/^[a-zA-Z0-9_-]{4,128}$/.test(messageId)) {
      res.status(400).json({ error: 'Invalid Gmail message ID.' });
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google OAuth Bearer token' });
      return;
    }

    const result = await trashGmailMessageForToken(
      authHeader.slice('Bearer '.length).trim(),
      messageId
    );
    res.json(result);
  } catch (err) {
    if (err instanceof GmailUpstreamError) {
      console.warn('Gmail trash upstream error:', err.status, err.details?.slice(0, 200));
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    console.error('Gmail trash error:', err);
    res.status(500).json({ error: 'Unable to trash email in Gmail' });
  }
});

app.post('/api/gmail/classify', async (req: Request, res: Response) => {
  if (!enforceAiRateLimit(req, res, 'gmail_classify', 30)) return;
  try {
    const items = Array.isArray(req.body?.emails)
      ? (req.body.emails as Array<{
          id?: string;
          gmailMessageId?: string;
          subject?: string;
          senderName?: string;
          senderEmail?: string;
          snippet?: string;
          labelIds?: string[];
        }>).slice(0, 40)
      : [];

    if (items.length === 0) {
      res.json({ categories: {}, aiUsed: false });
      return;
    }

    const resultMap: Record<string, GmailEmailCategory> = {};
    const toClassify: Array<{
      clientId: string;
      cacheId: string;
      subject: string;
      senderName: string;
      senderEmail: string;
      snippet: string;
      labelIds: string[];
    }> = [];

    for (const item of items) {
      const clientId = String(item.id || item.gmailMessageId || '').trim();
      const cacheId = String(item.gmailMessageId || item.id || '').trim();
      if (!clientId || !cacheId) continue;

      const cached = getCachedAiEmailCategory(cacheId);
      if (cached) {
        resultMap[clientId] = cached;
        continue;
      }

      const deterministic = classifyGmailEmailDeterministic({
        subject: String(item.subject || ''),
        senderName: String(item.senderName || ''),
        senderEmail: String(item.senderEmail || ''),
        snippet: String(item.snippet || ''),
        labelIds: Array.isArray(item.labelIds) ? item.labelIds : [],
      });

      toClassify.push({
        clientId,
        cacheId,
        subject: String(item.subject || '').slice(0, 180),
        senderName: String(item.senderName || '').slice(0, 120),
        senderEmail: String(item.senderEmail || '').slice(0, 160),
        snippet: String(item.snippet || '').slice(0, 260),
        labelIds: Array.isArray(item.labelIds) ? item.labelIds : [],
      });
      // Seed provisional fallback in case AI skips an ID
      resultMap[clientId] = deterministic;
    }

    if (toClassify.length === 0) {
      res.json({ categories: resultMap, aiUsed: true });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      for (const item of toClassify) {
        setCachedAiEmailCategory(item.cacheId, resultMap[item.clientId]);
      }
      res.json({ categories: resultMap, aiUsed: false });
      return;
    }

    try {
      const promptPayload = toClassify.map((it) => ({
        id: it.clientId,
        from: `${it.senderName} <${it.senderEmail}>`,
        subject: it.subject,
        snippet: it.snippet,
      }));

      const aiRes = await withTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Classify each email into EXACTLY ONE primary category from this list:
- "Personal"
- "Offers & Promotions"
- "Professional / Work"
- "Social"
- "Finance & Banking"
- "Travel & Bookings"
- "Other"

If uncertain or ambiguous, assign "Other". Never assign multiple categories.

Emails:
${JSON.stringify(promptPayload)}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                classifications: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      category: {
                        type: Type.STRING,
                        enum: [...GMAIL_PRIMARY_CATEGORIES],
                      },
                    },
                    required: ['id', 'category'],
                  },
                },
              },
              required: ['classifications'],
            },
          },
        }),
        15000,
        'Gmail email classification'
      );

      const parsed = JSON.parse((aiRes.text ?? '{}').trim()) as {
        classifications?: Array<{ id?: string; category?: string }>;
      };
      const validSet = new Set<string>(GMAIL_PRIMARY_CATEGORIES);
      const cacheIdByClientId = new Map(toClassify.map((t) => [t.clientId, t.cacheId]));
      for (const entry of parsed.classifications ?? []) {
        const clientId = String(entry.id || '').trim();
        const cat = String(entry.category || '').trim() as GmailEmailCategory;
        if (clientId && validSet.has(cat)) {
          resultMap[clientId] = cat;
          const cacheId = cacheIdByClientId.get(clientId) || clientId;
          setCachedAiEmailCategory(cacheId, cat);
        }
      }
      for (const item of toClassify) {
        setCachedAiEmailCategory(item.cacheId, resultMap[item.clientId]);
      }
      res.json({ categories: resultMap, aiUsed: true });
      return;
    } catch {
      // Fall back cleanly to deterministic classifier per unmapped item
      for (const item of toClassify) {
        setCachedAiEmailCategory(item.cacheId, resultMap[item.clientId]);
      }
      res.json({ categories: resultMap, aiUsed: false });
      return;
    }
  } catch (err) {
    console.error('Gmail classify error:', err);
    res.json({ categories: {}, aiUsed: false });
  }
});

app.post('/api/newsletter/translate-sections', async (req: Request, res: Response) => {
  if (!enforceAiRateLimit(req, res, 'nl_translate', 20)) return;
  try {
    const {
      sections = [],
      targetLanguage = 'hi',
      targetLanguageName = 'Hindi',
    } = req.body as {
      sections?: string[];
      targetLanguage?: string;
      targetLanguageName?: string;
    };

    if (!Array.isArray(sections) || sections.length === 0) {
      res.status(400).json({ error: 'Newsletter sections are required.' });
      return;
    }

    const cleanedSections = sections
      .slice(0, 80)
      .map((s) => (typeof s === 'string' ? s.trim().slice(0, 2000) : ''))
      .filter(Boolean);

    if (cleanedSections.length === 0) {
      res.status(400).json({ error: 'No readable sections found to translate.' });
      return;
    }

    const safeLang = resolveAllowedLanguage(targetLanguage, targetLanguageName);
    const cacheKey = hashShortKey(`${safeLang.code}:${JSON.stringify(cleanedSections)}`);
    const cached = aiTranslateCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini translation unavailable on server.',
        translatedSections: cleanedSections,
        fallbackUsed: true,
      });
      return;
    }

    const inflight = aiTranslateInflight.get(cacheKey);
    if (inflight) {
      const result = await inflight;
      res.json(result);
      return;
    }

    const languageGuidance =
      safeLang.code === 'hinglish'
        ? 'Natural everyday spoken Hinglish (easy Roman-script Hindi mixed with common English terms as spoken across India, e.g., "Aaj subah ke news mein..."). Avoid pure complex Sanskritized Hindi.'
        : safeLang.code === 'en'
          ? 'Clear, natural, warm everyday English easy to listen to aloud.'
          : `Natural, clear, warm spoken ${safeLang.name} in its native script, preserving all facts, numbers, dates, names, and original meaning accurately.`;

    const runPromise = (async () => {
      const response = await withTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Translate each item in the following JSON array of newsletter sections into ${safeLang.name}.

Style & Accuracy Rules:
1. Target language style: ${languageGuidance}
2. Preserve the EXACT original meaning, figures, dates, percentages, currency amounts, and organization/person names.
3. Keep each translated section conversational and natural to listen to when read aloud by a voice narrator.
4. Return a JSON object with "translatedSections" having the EXACT SAME length (${cleanedSections.length}) in the exact same order, where item i translates input item i.

Input Sections JSON:
${JSON.stringify(cleanedSections)}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translatedSections: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Translated sections matching the input array length and order.',
                },
              },
              required: ['translatedSections'],
            },
          },
        }),
        22000,
        'Newsletter translation'
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        translatedSections?: string[];
      };

      if (!Array.isArray(parsed.translatedSections) || parsed.translatedSections.length === 0) {
        throw new Error('Empty translation response');
      }

      const alignedSections = cleanedSections.map((original, idx) => {
        const candidate = parsed.translatedSections?.[idx];
        return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : original;
      });

      const payload = { translatedSections: alignedSections, fallbackUsed: false };
      aiTranslateCache.set(cacheKey, payload);
      return payload;
    })();

    aiTranslateInflight.set(cacheKey, runPromise);
    try {
      const result = await runPromise;
      res.json(result);
    } finally {
      aiTranslateInflight.delete(cacheKey);
    }
  } catch (err) {
    console.error('Newsletter translate error:', err);
    const details = extractGeminiErrorDetails(err);
    res.status(details.status).json({ error: details.message });
  }
});

app.post('/api/newsletter/summarize', async (req: Request, res: Response) => {
  if (!enforceAiRateLimit(req, res, 'nl_summarize', 20)) return;
  try {
    const {
      newsletterId = '',
      subject = '',
      senderName = '',
      dateLabel = '',
      sections = [],
      targetLanguage = 'hinglish',
      targetLanguageName = 'Hinglish',
    } = req.body as {
      newsletterId?: string;
      subject?: string;
      senderName?: string;
      dateLabel?: string;
      sections?: string[];
      targetLanguage?: string;
      targetLanguageName?: string;
    };

    const cleanedSections = Array.isArray(sections)
      ? sections
          .slice(0, 100)
          .map((s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : ''))
          .filter(Boolean)
      : [];

    if (cleanedSections.length === 0 && !String(subject || '').trim()) {
      res.status(400).json({ error: 'No readable newsletter content found to summarize.' });
      return;
    }

    const safeLang = resolveAllowedLanguage(targetLanguage, targetLanguageName);
    const combinedText = cleanedSections.join('\n\n').slice(0, 18000);
    const cacheKey = hashShortKey(`${safeLang.code}:${String(newsletterId || '')}:${String(subject || '')}:${combinedText.slice(0, 2000)}:${combinedText.length}`);
    const cached = aiSummaryCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI summary service is unavailable on the server. Please try again later.',
      });
      return;
    }

    const inflight = aiSummaryInflight.get(cacheKey);
    if (inflight) {
      const result = await inflight;
      res.json(result);
      return;
    }

    const wordCount = combinedText.split(/\s+/).filter(Boolean).length;
    const lengthGuidance =
      wordCount < 250
        ? 'Short newsletter (~30 to 45 seconds spoken, roughly 60 to 110 words). Keep it crisp in 1 to 2 concise parts without forcing multiple headings.'
        : wordCount <= 700
          ? 'Medium newsletter (~1 to 2 minutes spoken, roughly 140 to 260 words). Organize into 2 to 4 clear, focused parts with short headings where helpful.'
          : 'Detailed newsletter (~2 to 3 minutes spoken, roughly 250 to 400 words). Organize into 3 to 5 clear parts with helpful headings covering core developments, key numbers/dates, and main takeaway.';

    const languageGuidance =
      safeLang.code === 'hinglish'
        ? 'Natural everyday spoken Hinglish (easy Roman-script Hindi mixed with common English words as spoken across India, e.g., "Yeh newsletter batata hai ki..."). Write BOTH headings and content in natural Hinglish. Avoid complex pure Sanskritized Hindi.'
        : safeLang.code === 'hi'
          ? 'Natural, clear, warm spoken Hindi in Devanagari script. Write BOTH headings and content in simple Hindi.'
          : safeLang.code === 'en'
            ? 'Clear, natural, concise everyday English easy to read and listen to aloud.'
            : `Natural, clear, warm ${safeLang.name} in its native script for both headings and content.`;

    const systemInstruction = `You are VaaniSetu's newsletter summarization specialist. Your job is to create genuinely insightful, voice-friendly summaries so users understand all important information without reading or listening to the entire newsletter.

STRICT RULES:
1. Language: ${languageGuidance}
2. Central Topic & Key Value: Identify the central topic, extract the most important developments, preserve relevant statistics, percentages, currency amounts, dates, deadlines, and names of people/organizations, and state the main takeaway clearly.
3. Strip Fluff: Remove generic greetings, introductions, repetitions, promotional/marketing fluff, sponsor CTAs, and footer boilerplate.
4. Zero Hallucination: ONLY include facts, figures, dates, and claims actually present in the provided newsletter. Never add external facts or speculate.
5. Adaptive Structure: Where appropriate (especially for medium/detailed newsletters), organize logically around what the newsletter is about, important developments, what the reader should know, important numbers/dates/findings, and main takeaway — using natural headings in ${safeLang.name}. Do NOT force all five headings into every summary; keep short newsletters concise with empty headings ("") when a heading isn't needed.
6. Length & Pacing: ${lengthGuidance} Prioritize important information over arbitrary limits.
7. Clean Plain Text: Do not use markdown symbols (*, #, _), raw URLs, or bullet characters inside the text so it reads cleanly and speaks naturally via text-to-speech.`;

    const promptContent = `Newsletter ID: ${String(newsletterId || 'unknown').slice(0, 120)}
Sender: ${String(senderName || 'Newsletter').slice(0, 120)}
Date: ${String(dateLabel || 'Recent').slice(0, 80)}
Subject: ${String(subject || '(Untitled Newsletter)').slice(0, 220)}

Full Newsletter Content:
${combinedText}`;

    const generateSummaryCall = () =>
      withTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: promptContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: {
                  type: Type.STRING,
                  description: `One concise sentence summarizing the central topic in ${safeLang.name}.`,
                },
                sections: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      heading: {
                        type: Type.STRING,
                        description: `Optional short heading in ${safeLang.name}, or empty string if unnecessary.`,
                      },
                      content: {
                        type: Type.STRING,
                        description: `Concise, informative, voice-friendly summary point in ${safeLang.name}.`,
                      },
                    },
                    required: ['heading', 'content'],
                  },
                  description: 'Ordered summary sections covering the key information and takeaway.',
                },
              },
              required: ['headline', 'sections'],
            },
          },
        }),
        22000,
        'Newsletter summarization'
      );

    const runPromise = (async () => {
      let response;
      try {
        response = await generateSummaryCall();
      } catch (firstErr) {
        const firstDetails = extractGeminiErrorDetails(firstErr);
        if (firstDetails.status === 503) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          response = await generateSummaryCall();
        } else {
          throw firstErr;
        }
      }

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        headline?: string;
        sections?: Array<{ heading?: string; content?: string }>;
      };

      const cleanHeadline = typeof parsed.headline === 'string' ? parsed.headline.trim() : '';
      const cleanSections = Array.isArray(parsed.sections)
        ? parsed.sections
            .map((sec) => ({
              heading: typeof sec?.heading === 'string' && sec.heading.trim() ? sec.heading.trim() : undefined,
              content: typeof sec?.content === 'string' ? sec.content.trim() : '',
            }))
            .filter((sec) => sec.content.length > 0)
        : [];

      if (!cleanHeadline && cleanSections.length === 0) {
        throw new Error('Empty summary returned from AI model.');
      }

      const payload = {
        headline: cleanHeadline || String(subject || '').trim(),
        sections: cleanSections,
      };
      aiSummaryCache.set(cacheKey, payload);
      return payload;
    })();

    aiSummaryInflight.set(cacheKey, runPromise);
    try {
      const result = await runPromise;
      res.json(result);
    } finally {
      aiSummaryInflight.delete(cacheKey);
    }
  } catch (err) {
    console.error('Newsletter summarize error:', err);
    const details = extractGeminiErrorDetails(err);
    res.status(details.status).json({ error: details.message });
  }
});

function parseRetryDelaySeconds(rawMessage: string): number | undefined {
  const retryInMatch = rawMessage.match(/retry in\s+(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/i);
  if (retryInMatch) {
    const hours = Number(retryInMatch[1] || 0);
    const minutes = Number(retryInMatch[2] || 0);
    const seconds = Number(retryInMatch[3] || 0);
    const total = Math.ceil(hours * 3600 + minutes * 60 + seconds);
    if (total > 0) return total;
  }
  const retryDelayMatch = rawMessage.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (retryDelayMatch) {
    const parsed = Number(retryDelayMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

function extractGeminiErrorDetails(err: unknown): {
  status: number;
  message: string;
  isQuotaExceeded: boolean;
  retryAfterSeconds?: number;
} {
  const errObj = err as { status?: number; code?: number; message?: string } | undefined;
  let rawMessage =
    typeof errObj?.message === 'string' && errObj.message.trim()
      ? errObj.message.trim()
      : 'Gemini API request failed.';
  let parsedCode: number | undefined;
  if (rawMessage.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (typeof parsed?.error?.code === 'number') {
        parsedCode = parsed.error.code;
      }
      if (typeof parsed?.error?.message === 'string' && parsed.error.message.trim()) {
        rawMessage = parsed.error.message.trim();
      }
    } catch {
      // keep rawMessage as-is if not JSON
    }
  }
  const statusCandidate = Number(errObj?.status ?? errObj?.code ?? parsedCode);
  const isQuotaMessage =
    /RESOURCE_EXHAUSTED|quota exceeded|rate limit/i.test(rawMessage) || statusCandidate === 429;
  const status = isQuotaMessage
    ? 429
    : Number.isInteger(statusCandidate) && statusCandidate >= 400 && statusCandidate < 600
      ? statusCandidate
      : 500;
  const retryAfterSeconds = isQuotaMessage ? parseRetryDelaySeconds(rawMessage) ?? 60 : undefined;
  return {
    status,
    message: isQuotaMessage
      ? 'Free-tier Gemini AI voice quota exceeded. Please try again later or set a billing-enabled API key in Settings > Secrets.'
      : status === 503
        ? 'AI service is experiencing high demand right now. Please tap Retry in a moment.'
        : rawMessage.slice(0, 300),
    isQuotaExceeded: isQuotaMessage,
    retryAfterSeconds,
  };
}

let ttsQuotaCooldownUntilMs = 0;
let ttsQuotaApiKeySnapshot = '';

async function synthesizeGeminiSpeech(params: {
  text: string;
  languageName: string;
  styleContext?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('Gemini TTS unavailable on server.') as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  if (ttsQuotaApiKeySnapshot !== apiKey) {
    ttsQuotaApiKeySnapshot = apiKey;
    ttsQuotaCooldownUntilMs = 0;
  }

  if (Date.now() < ttsQuotaCooldownUntilMs) {
    const remainingSec = Math.max(1, Math.ceil((ttsQuotaCooldownUntilMs - Date.now()) / 1000));
    const err = new Error(
      `Gemini TTS quota cooldown active. Please retry in ${remainingSec}s.`
    ) as Error & { status?: number };
    err.status = 429;
    throw err;
  }

  const cacheKey = hashShortKey(`${params.languageName}:${params.styleContext ?? ''}:${params.text}`);
  const cached = ttsResponseCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const inflight = ttsInflightRequests.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const ai = getGeminiTtsClient(apiKey);

  const style =
    params.styleContext ??
    `Warm, clear, natural ${params.languageName} voice assistant speaking calmly and clearly`;

  const requestPromise = (async () => {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: params.text,
                  speechMetadata: { style },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        }),
        20000,
        'Gemini TTS'
      );

      const audioPart = response.candidates?.[0]?.content?.parts?.find(
        (part) => part.inlineData?.data
      );
      const audioBase64 = audioPart?.inlineData?.data;
      const mimeType = audioPart?.inlineData?.mimeType || 'audio/wav';

      if (!audioBase64) {
        const err = new Error('No audio returned from TTS model.') as Error & { status?: number };
        err.status = 502;
        throw err;
      }

      const payload = { audioBase64, mimeType };
      ttsResponseCache.set(cacheKey, payload);
      return payload;
    } catch (err) {
      const details = extractGeminiErrorDetails(err);
      if (details.status === 429) {
        const cooldownSec = Math.max(60, Math.min(details.retryAfterSeconds ?? 60, 3600));
        ttsQuotaCooldownUntilMs = Date.now() + cooldownSec * 1000;
        const wrapped = new Error(
          `RESOURCE_EXHAUSTED: Please retry in ${details.retryAfterSeconds ?? cooldownSec}s.`
        ) as Error & { status?: number };
        wrapped.status = 429;
        throw wrapped;
      }
      throw err;
    }
  })();

  ttsInflightRequests.set(cacheKey, requestPromise);
  try {
    return await requestPromise;
  } finally {
    ttsInflightRequests.delete(cacheKey);
  }
}

app.post('/api/tts', async (req: Request, res: Response) => {
  if (!enforceAiRateLimit(req, res, 'tts', 45)) return;
  try {
    const { text, language, languageName } = req.body as {
      text?: string;
      language?: string;
      languageName?: string;
    };

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const safeLang = resolveAllowedLanguage(language, languageName);
    const trimmedText = text.trim().slice(0, 2500);
    const result = await synthesizeGeminiSpeech({
      text: trimmedText,
      languageName: safeLang.name,
      styleContext: `Warm, clear, natural ${safeLang.name} personal voice assistant speaking calmly and clearly`,
    });
    res.json(result);
  } catch (err) {
    const details = extractGeminiErrorDetails(err);
    if (details.status === 429) {
      console.warn(`Voice TTS rate/quota limit reached (retry in ${details.retryAfterSeconds ?? 60}s).`);
      res.status(429).json({
        error: details.message,
        isQuotaExceeded: true,
        retryAfterSeconds: details.retryAfterSeconds ?? 60,
      });
      return;
    }
    console.error('Voice TTS error:', details.message);
    res.status(details.status).json({ error: details.message });
  }
});

app.post('/api/newsletter/tts', async (req: Request, res: Response) => {
  if (!enforceAiRateLimit(req, res, 'nl_tts', 45)) return;
  try {
    const { text, language, languageName } = req.body as {
      text?: string;
      language?: string;
      languageName?: string;
    };

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const safeLang = resolveAllowedLanguage(language ?? 'en', languageName ?? 'English');
    const trimmedText = text.trim().slice(0, 2500);
    const result = await synthesizeGeminiSpeech({
      text: trimmedText,
      languageName: safeLang.name,
      styleContext: `Warm, clear, natural ${safeLang.name} audio narrator reading a newsletter calmly and articulately`,
    });
    res.json(result);
  } catch (err) {
    const details = extractGeminiErrorDetails(err);
    if (details.status === 429) {
      console.warn(`Newsletter TTS rate/quota limit reached (retry in ${details.retryAfterSeconds ?? 60}s).`);
      res.status(429).json({
        error: details.message,
        isQuotaExceeded: true,
        retryAfterSeconds: details.retryAfterSeconds ?? 60,
      });
      return;
    }
    console.error('Newsletter TTS error:', details.message);
    res.status(details.status).json({ error: details.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VaaniSetu server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
