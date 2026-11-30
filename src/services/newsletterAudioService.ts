import type { LanguageCode, NewsletterItem } from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';

export interface NewsletterSection {
  index: number;
  kind: 'subject' | 'body';
  bodyBlockIndex: number | null;
  text: string;
}

export interface HtmlBlockAnalysis {
  blocks: Array<{ blockIndex: number; text: string }>;
  elementIndexMap: WeakMap<Element, number>;
}

const SKIPPED_DOM_TAGS = new Set([
  'script',
  'style',
  'noscript',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'svg',
  'canvas',
  'meta',
  'link',
  'head',
  'title',
]);

const SKIPPED_AUDIO_CONTAINER_TAGS = new Set(['nav', 'aside', 'footer']);

const READABLE_LEAF_BLOCK_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'blockquote',
  'li',
  'pre',
]);

const CONTAINER_FALLBACK_TAGS = new Set(['div', 'td', 'th', 'section', 'article']);

export function isSkippableAudioBoilerplate(rawText: string): boolean {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (!text) return true;
  if (text.length < 2) return true;

  const lower = text.toLowerCase();

  // Short UI/navigation/boilerplate phrases common in newsletter headers & footers
  if (
    /^(unsubscribe|manage preferences|update preferences|email preferences|view in browser|view online|read online|privacy policy|terms of service|terms & conditions|advertisement|sponsored|sponsored ad|forward to a friend|share this issue)$/i.test(
      lower
    )
  ) {
    return true;
  }

  if (
    text.length < 220 &&
    /\b(unsubscribe|manage your preferences|update your email preferences|view this email in your browser|you are receiving this email because|copyright\s*©|all rights reserved)\b/i.test(
      lower
    )
  ) {
    return true;
  }

  return false;
}

function isHiddenDomElement(el: Element): boolean {
  if (el.getAttribute('aria-hidden') === 'true') return true;
  if (el.getAttribute('role') === 'navigation') return true;
  const styleAttr = (el.getAttribute('style') ?? '').toLowerCase();
  return (
    styleAttr.includes('display:none') ||
    styleAttr.includes('display: none') ||
    styleAttr.includes('visibility:hidden') ||
    styleAttr.includes('visibility: hidden')
  );
}

export function analyzeNewsletterHtmlDom(htmlBody: string): {
  doc: Document | null;
  analysis: HtmlBlockAnalysis;
} {
  const emptyAnalysis: HtmlBlockAnalysis = {
    blocks: [],
    elementIndexMap: new WeakMap<Element, number>(),
  };

  if (!htmlBody || typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return { doc: null, analysis: emptyAnalysis };
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlBody, 'text/html');
    const blocks: Array<{ blockIndex: number; text: string }> = [];
    const elementIndexMap = new WeakMap<Element, number>();

    const walk = (node: ChildNode, insideAudioSkipContainer: boolean) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as Element;
      const tag = el.tagName.toLowerCase();

      if (SKIPPED_DOM_TAGS.has(tag) || isHiddenDomElement(el)) {
        return;
      }

      const nextSkipAudio = insideAudioSkipContainer || SKIPPED_AUDIO_CONTAINER_TAGS.has(tag);

      if (!nextSkipAudio && READABLE_LEAF_BLOCK_TAGS.has(tag)) {
        const hasNestedBlock = Boolean(
          el.querySelector('h1, h2, h3, h4, h5, h6, p, blockquote, li, pre')
        );
        if (!hasNestedBlock) {
          const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
          if (text && !isSkippableAudioBoilerplate(text)) {
            const blockIndex = blocks.length;
            blocks.push({ blockIndex, text });
            elementIndexMap.set(el, blockIndex);
          }
          return;
        }
      }

      if (!nextSkipAudio && CONTAINER_FALLBACK_TAGS.has(tag)) {
        const hasNestedBlockOrContainer = Boolean(
          el.querySelector(
            'h1, h2, h3, h4, h5, h6, p, blockquote, ul, ol, li, pre, table, div, section, article'
          )
        );
        if (!hasNestedBlockOrContainer) {
          const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
          if (text && !isSkippableAudioBoilerplate(text)) {
            const blockIndex = blocks.length;
            blocks.push({ blockIndex, text });
            elementIndexMap.set(el, blockIndex);
          }
          return;
        }
      }

      for (const child of Array.from(el.childNodes)) {
        walk(child, nextSkipAudio);
      }
    };

    for (const child of Array.from(doc.body.childNodes)) {
      walk(child, false);
    }

    return {
      doc,
      analysis: { blocks, elementIndexMap },
    };
  } catch {
    return { doc: null, analysis: emptyAnalysis };
  }
}

export function splitPlainNewsletterParagraphs(plainContent: string): string[] {
  return plainContent
    .split(/\n{2,}/)
    .map((para) => para.replace(/\s+/g, ' ').trim())
    .filter((para) => Boolean(para) && !isSkippableAudioBoilerplate(para));
}

export function extractNewsletterSections(newsletter: NewsletterItem): NewsletterSection[] {
  const sections: NewsletterSection[] = [];
  const cleanSubject = newsletter.subject.replace(/\s+/g, ' ').trim();

  if (cleanSubject) {
    sections.push({
      index: 0,
      kind: 'subject',
      bodyBlockIndex: null,
      text: cleanSubject,
    });
  }

  let bodyTexts: Array<{ blockIndex: number; text: string }> = [];

  if (newsletter.htmlBody) {
    const { analysis } = analyzeNewsletterHtmlDom(newsletter.htmlBody);
    bodyTexts = analysis.blocks;
  }

  if (bodyTexts.length === 0) {
    const plain = (newsletter.textBody || newsletter.snippet || '').trim();
    const paragraphs = splitPlainNewsletterParagraphs(plain);
    bodyTexts = paragraphs.map((text, idx) => ({ blockIndex: idx, text }));
  }

  for (const item of bodyTexts) {
    sections.push({
      index: sections.length,
      kind: 'body',
      bodyBlockIndex: item.blockIndex,
      text: item.text,
    });
  }

  return sections;
}

const DEFAULT_WORDS_PER_MINUTE = 200;

export function estimateNewsletterReadingMinutes(newsletter: NewsletterItem): number {
  const sections = extractNewsletterSections(newsletter);
  const extractedText = sections.map((s) => s.text).join(' ').trim();
  const plainFallback = `${newsletter.subject ?? ''} ${newsletter.textBody ?? ''} ${newsletter.snippet ?? ''}`.trim();

  const extractedWords = extractedText ? extractedText.split(/\s+/).filter(Boolean).length : 0;
  const fallbackWords = plainFallback ? plainFallback.split(/\s+/).filter(Boolean).length : 0;
  const totalWords = Math.max(extractedWords, fallbackWords);

  return Math.max(1, Math.ceil(totalWords / DEFAULT_WORDS_PER_MINUTE));
}

export function formatNewsletterReadingTime(minutes: number): string {
  const safeMinutes = Math.max(1, Math.round(minutes));
  return `${safeMinutes} min read`;
}

export function getLanguageDisplayLabel(code: LanguageCode): string {
  const found = SUPPORTED_LANGUAGES.find((l) => l.code === code);
  if (!found) return code;
  if (code === 'en') return 'English';
  if (code === 'hinglish') return 'Hinglish';
  return `${found.name} (${found.nativeName})`;
}

export function getLanguageSpeechLangTag(code: LanguageCode): string {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.ttsLang ?? 'en-IN';
}

function isLikelyPlainEnglishText(texts: string[]): boolean {
  const joined = texts.join(' ');
  // If any Indic or non-Latin script characters exist, translation to English is needed
  return !/[\u0900-\u0D7F]/.test(joined);
}

export async function translateNewsletterSections(
  sections: string[],
  targetLanguage: LanguageCode,
  signal?: AbortSignal
): Promise<{ translatedSections: string[]; usedTranslation: boolean }> {
  if (sections.length === 0) {
    return { translatedSections: [], usedTranslation: false };
  }

  if (targetLanguage === 'en' && isLikelyPlainEnglishText(sections)) {
    return { translatedSections: sections, usedTranslation: false };
  }

  const langOption = SUPPORTED_LANGUAGES.find((l) => l.code === targetLanguage);
  const targetLanguageName = langOption?.name ?? 'Hindi';

  const res = await fetch('/api/newsletter/translate-sections', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sections,
      targetLanguage,
      targetLanguageName,
    }),
    signal,
  });

  if (!res.ok) {
    throw new Error(`Translation failed (${res.status})`);
  }

  const data = (await res.json()) as {
    translatedSections?: string[];
    fallbackUsed?: boolean;
  };

  if (!Array.isArray(data.translatedSections) || data.translatedSections.length === 0) {
    throw new Error('Invalid translation payload');
  }

  return {
    translatedSections: sections.map((orig, i) => {
      const candidate = data.translatedSections?.[i];
      return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : orig;
    }),
    usedTranslation: !data.fallbackUsed,
  };
}

let newsletterTtsCooldownUntilMs = 0;

export class NewsletterTtsError extends Error {
  status: number;
  isQuotaExceeded: boolean;

  constructor(message: string, status: number, isQuotaExceeded = false) {
    super(message);
    this.status = status;
    this.isQuotaExceeded = isQuotaExceeded;
  }
}

export function isNewsletterTtsInCooldown(): boolean {
  return Date.now() < newsletterTtsCooldownUntilMs;
}

export async function fetchNewsletterSectionAudioBlobUrl(
  text: string,
  targetLanguage: LanguageCode,
  signal?: AbortSignal
): Promise<string> {
  if (Date.now() < newsletterTtsCooldownUntilMs) {
    throw new NewsletterTtsError(
      'Free-tier Gemini AI voice quota exceeded. Using device voice or retry later.',
      429,
      true
    );
  }

  const langOption = SUPPORTED_LANGUAGES.find((l) => l.code === targetLanguage);
  const languageName = langOption?.name ?? 'English';

  const res = await fetch('/api/newsletter/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      language: targetLanguage,
      languageName,
    }),
    signal,
  });

  if (!res.ok) {
    let message = `TTS failed (${res.status})`;
    let isQuota = res.status === 429;
    let retryAfter = 60;
    try {
      const errBody = (await res.json()) as {
        error?: string;
        isQuotaExceeded?: boolean;
        retryAfterSeconds?: number;
      };
      if (errBody.error) message = errBody.error;
      if (errBody.isQuotaExceeded) isQuota = true;
      if (typeof errBody.retryAfterSeconds === 'number' && errBody.retryAfterSeconds > 0) {
        retryAfter = errBody.retryAfterSeconds;
      }
    } catch {
      // ignore JSON parse error
    }
    if (res.status === 429 || res.status === 503 || isQuota) {
      const cooldownSec = Math.max(60, Math.min(retryAfter, 3600));
      newsletterTtsCooldownUntilMs = Date.now() + cooldownSec * 1000;
    }
    throw new NewsletterTtsError(message, res.status, isQuota);
  }

  const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
  if (!data.audioBase64) {
    throw new NewsletterTtsError('Missing audio payload', 502);
  }

  const binary = atob(data.audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

let newsletterFallbackNonce = 0;
let newsletterFallbackTimer: number | null = null;
let newsletterFallbackWatchdog: number | null = null;
let newsletterFallbackUtterance: SpeechSynthesisUtterance | null = null;

function waitForNewsletterVoices(maxWaitMs = 220): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', finish);
    window.setTimeout(finish, maxWaitMs);
  });
}

export function stopBrowserSpeechFallback(): void {
  newsletterFallbackNonce += 1;
  if (newsletterFallbackTimer !== null) {
    window.clearTimeout(newsletterFallbackTimer);
    newsletterFallbackTimer = null;
  }
  if (newsletterFallbackWatchdog !== null) {
    window.clearTimeout(newsletterFallbackWatchdog);
    newsletterFallbackWatchdog = null;
  }
  newsletterFallbackUtterance = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function speakSectionViaBrowserFallback(params: {
  text: string;
  language: LanguageCode;
  speechRate: number;
  onEnd: () => void;
  onError: () => void;
}): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  stopBrowserSpeechFallback();
  const runNonce = newsletterFallbackNonce;
  const synth = window.speechSynthesis;

  void (async () => {
    const voices = await waitForNewsletterVoices(220);
    if (runNonce !== newsletterFallbackNonce) return;

    if (voices.length === 0) {
      params.onError();
      return;
    }

    await new Promise<void>((resolve) => {
      newsletterFallbackTimer = window.setTimeout(() => {
        newsletterFallbackTimer = null;
        resolve();
      }, 60);
    });
    if (runNonce !== newsletterFallbackNonce) return;

    const utterance = new SpeechSynthesisUtterance(params.text);
    const ttsLang = getLanguageSpeechLangTag(params.language);
    utterance.lang = ttsLang;
    utterance.rate = Math.min(3.0, Math.max(0.5, params.speechRate));

    const baseLang = ttsLang.split('-')[0].toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === ttsLang.toLowerCase() && v.localService) ||
      voices.find((v) => v.lang.toLowerCase() === ttsLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(`${baseLang}-`) && v.localService) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(baseLang)) ||
      (params.language === 'hinglish'
        ? voices.find((v) => v.lang.toLowerCase() === 'en-in' && v.localService) ||
          voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en') && v.localService) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en'))
        : undefined) ||
      voices.find((v) => v.lang.toLowerCase().endsWith('-in') && v.localService) ||
      voices.find((v) => v.localService) ||
      voices[0];
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    newsletterFallbackUtterance = utterance;
    let started = false;
    let settled = false;

    utterance.onstart = () => {
      if (runNonce !== newsletterFallbackNonce || settled) return;
      started = true;
      if (newsletterFallbackWatchdog !== null) {
        window.clearTimeout(newsletterFallbackWatchdog);
        newsletterFallbackWatchdog = null;
      }
    };

    utterance.onend = () => {
      if (runNonce !== newsletterFallbackNonce || settled) return;
      settled = true;
      if (newsletterFallbackWatchdog !== null) {
        window.clearTimeout(newsletterFallbackWatchdog);
        newsletterFallbackWatchdog = null;
      }
      if (newsletterFallbackUtterance === utterance) {
        newsletterFallbackUtterance = null;
      }
      params.onEnd();
    };

    utterance.onerror = (ev) => {
      if (runNonce !== newsletterFallbackNonce || settled) return;
      settled = true;
      if (newsletterFallbackWatchdog !== null) {
        window.clearTimeout(newsletterFallbackWatchdog);
        newsletterFallbackWatchdog = null;
      }
      if (newsletterFallbackUtterance === utterance) {
        newsletterFallbackUtterance = null;
      }
      if (ev.error === 'interrupted' || ev.error === 'canceled') {
        return;
      }
      params.onError();
    };

    try {
      if (synth.paused) {
        synth.resume();
      }
      synth.speak(utterance);
    } catch {
      settled = true;
      newsletterFallbackUtterance = null;
      params.onError();
      return;
    }

    newsletterFallbackWatchdog = window.setTimeout(() => {
      newsletterFallbackWatchdog = null;
      if (runNonce !== newsletterFallbackNonce || settled || started) return;
      settled = true;
      newsletterFallbackUtterance = null;
      try {
        synth.cancel();
      } catch {
        // ignore
      }
      params.onError();
    }, 2500);
  })();

  return true;
}
