import type {
  LanguageCode,
  NewsletterItem,
  NewsletterSummaryResult,
  NewsletterSummarySection,
} from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';
import { extractNewsletterSections } from './newsletterAudioService';

const SUMMARY_STORAGE_PREFIX = 'vaanisetu_newsletter_summaries_v1';
const MAX_CACHED_SUMMARIES = 100;
const WORDS_PER_MINUTE_SPEECH = 135;

const memoryCacheByScope = new Map<string, Map<string, NewsletterSummaryResult>>();
const inflightRequests = new Map<string, Promise<NewsletterSummaryResult>>();

function getCacheKey(newsletterId: string, language: LanguageCode): string {
  return `${newsletterId}::${language}`;
}

function hashStringFnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function computeNewsletterContentHash(newsletter: NewsletterItem): string {
  const sections = extractNewsletterSections(newsletter);
  const rawContent =
    sections.length > 0
      ? sections.map((s) => s.text).join('\n')
      : `${newsletter.subject ?? ''}\n${newsletter.textBody ?? ''}\n${newsletter.snippet ?? ''}`;
  const normalized = `${newsletter.senderName ?? ''}|${newsletter.subject ?? ''}|${rawContent
    .replace(/\s+/g, ' ')
    .trim()}`;
  return hashStringFnv1a(normalized);
}

function loadScopeMap(scope: string): Map<string, NewsletterSummaryResult> {
  const existing = memoryCacheByScope.get(scope);
  if (existing) return existing;

  const map = new Map<string, NewsletterSummaryResult>();
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(`${SUMMARY_STORAGE_PREFIX}::${scope}`);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            if (
              entry &&
              typeof entry === 'object' &&
              typeof (entry as NewsletterSummaryResult).newsletterId === 'string' &&
              typeof (entry as NewsletterSummaryResult).language === 'string' &&
              typeof (entry as NewsletterSummaryResult).contentHash === 'string' &&
              typeof (entry as NewsletterSummaryResult).summaryText === 'string'
            ) {
              const item = entry as NewsletterSummaryResult;
              map.set(getCacheKey(item.newsletterId, item.language), item);
            }
          }
        }
      }
    } catch {
      // ignore corrupted localStorage cache
    }
  }
  memoryCacheByScope.set(scope, map);
  return map;
}

function persistScopeMap(scope: string, map: Map<string, NewsletterSummaryResult>): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Array.from(map.values()).slice(-MAX_CACHED_SUMMARIES);
    window.localStorage.setItem(`${SUMMARY_STORAGE_PREFIX}::${scope}`, JSON.stringify(entries));
  } catch {
    // ignore storage quota limits
  }
}

export function getCachedNewsletterSummary(
  newsletter: NewsletterItem,
  language: LanguageCode,
  userScope = 'guest'
): NewsletterSummaryResult | null {
  const map = loadScopeMap(userScope);
  const key = getCacheKey(newsletter.id, language);
  const cached = map.get(key);
  if (!cached) return null;

  const currentHash = computeNewsletterContentHash(newsletter);
  if (cached.contentHash !== currentHash) {
    return null;
  }

  // Refresh LRU recency
  map.delete(key);
  map.set(key, cached);
  return cached;
}

export function saveCachedNewsletterSummary(
  summary: NewsletterSummaryResult,
  userScope = 'guest'
): void {
  const map = loadScopeMap(userScope);
  const key = getCacheKey(summary.newsletterId, summary.language);
  map.delete(key);
  map.set(key, summary);

  while (map.size > MAX_CACHED_SUMMARIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }

  persistScopeMap(userScope, map);
}

function buildSummaryPlainText(
  headline: string,
  sections: NewsletterSummarySection[]
): string {
  const parts: string[] = [];
  if (headline.trim()) {
    parts.push(headline.trim());
  }
  for (const sec of sections) {
    const line = sec.heading ? `${sec.heading}: ${sec.content}` : sec.content;
    if (line.trim()) {
      parts.push(line.trim());
    }
  }
  return parts.join('\n\n');
}

function estimateListenSecondsFromText(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(15, Math.round((words / WORDS_PER_MINUTE_SPEECH) * 60));
}

export function formatSummaryListenTime(seconds: number): string {
  const safe = Math.max(15, Math.round(seconds));
  if (safe < 55) {
    const rounded = Math.max(20, Math.round(safe / 5) * 5);
    return `~${rounded} sec listen`;
  }
  const mins = Math.max(1, Math.round(safe / 60));
  return `~${mins} min listen`;
}

export async function getOrGenerateNewsletterSummary(params: {
  newsletter: NewsletterItem;
  language: LanguageCode;
  userScope?: string;
  forceRegenerate?: boolean;
  signal?: AbortSignal;
}): Promise<{ summary: NewsletterSummaryResult; fromCache: boolean }> {
  const {
    newsletter,
    language,
    userScope = 'guest',
    forceRegenerate = false,
    signal,
  } = params;

  if (!forceRegenerate) {
    const cached = getCachedNewsletterSummary(newsletter, language, userScope);
    if (cached) {
      return { summary: cached, fromCache: true };
    }
  }

  const contentHash = computeNewsletterContentHash(newsletter);
  const inflightKey = `${userScope}::${newsletter.id}::${language}::${contentHash}`;

  const existingPromise = !forceRegenerate ? inflightRequests.get(inflightKey) : undefined;
  if (existingPromise) {
    const summary = await existingPromise;
    return { summary, fromCache: false };
  }

  const extracted = extractNewsletterSections(newsletter)
    .map((s) => s.text)
    .filter(Boolean);
  const fallbackTexts = extracted.length > 0
    ? extracted
    : [newsletter.subject, newsletter.textBody || newsletter.snippet || ''].filter(Boolean);

  const langOption = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  const targetLanguageName = langOption?.name ?? 'Hinglish';

  const requestPromise = (async (): Promise<NewsletterSummaryResult> => {
    const res = await fetch('/api/newsletter/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        newsletterId: newsletter.id,
        subject: newsletter.subject,
        senderName: newsletter.senderName,
        dateLabel: `${newsletter.dateLabel} ${newsletter.timeLabel}`.trim(),
        sections: fallbackTexts,
        targetLanguage: language,
        targetLanguageName,
      }),
      signal,
    });

    if (!res.ok) {
      let msg = `Could not generate summary (${res.status}).`;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (errBody.error) msg = errBody.error;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(msg);
    }

    const data = (await res.json()) as {
      headline?: string;
      sections?: Array<{ heading?: string; content?: string }>;
    };

    const headline =
      typeof data.headline === 'string' && data.headline.trim()
        ? data.headline.trim()
        : newsletter.subject;
    const sections: NewsletterSummarySection[] = Array.isArray(data.sections)
      ? data.sections
          .map((sec) => ({
            heading:
              typeof sec?.heading === 'string' && sec.heading.trim()
                ? sec.heading.trim()
                : undefined,
            content: typeof sec?.content === 'string' ? sec.content.trim() : '',
          }))
          .filter((sec) => sec.content.length > 0)
      : [];

    if (!headline && sections.length === 0) {
      throw new Error('Summary came back empty. Please try again.');
    }

    const summaryText = buildSummaryPlainText(headline, sections);
    const result: NewsletterSummaryResult = {
      newsletterId: newsletter.id,
      language,
      contentHash,
      headline,
      sections,
      summaryText,
      estimatedListenSeconds: estimateListenSecondsFromText(summaryText),
      generatedAtIso: new Date().toISOString(),
    };

    saveCachedNewsletterSummary(result, userScope);
    return result;
  })();

  inflightRequests.set(inflightKey, requestPromise);
  try {
    const summary = await requestPromise;
    return { summary, fromCache: false };
  } finally {
    if (inflightRequests.get(inflightKey) === requestPromise) {
      inflightRequests.delete(inflightKey);
    }
  }
}

export interface SummarySpeechSegment {
  text: string;
  sectionIndex: number | null; // null = headline or announcement
}

function splitLongSpeechChunk(text: string, maxLen = 420): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.match(/[^.!?।\n]+[.!?।]?/g) ?? [clean];
  const chunks: string[] = [];
  let current = '';

  for (const raw of sentences) {
    const piece = raw.trim();
    if (!piece) continue;
    if (current && current.length + 1 + piece.length > maxLen) {
      chunks.push(current.trim());
      current = piece;
    } else {
      current = current ? `${current} ${piece}` : piece;
    }
  }
  if (current.trim()) {
    chunks.push(current.trim());
  }
  return chunks.length > 0 ? chunks : [clean];
}

export function buildSummarySpeechSegments(
  summary: NewsletterSummaryResult
): SummarySpeechSegment[] {
  const segments: SummarySpeechSegment[] = [];

  if (summary.headline.trim()) {
    for (const chunk of splitLongSpeechChunk(summary.headline)) {
      segments.push({ text: chunk, sectionIndex: null });
    }
  }

  summary.sections.forEach((sec, idx) => {
    const combined = sec.heading ? `${sec.heading}. ${sec.content}` : sec.content;
    for (const chunk of splitLongSpeechChunk(combined)) {
      segments.push({ text: chunk, sectionIndex: idx });
    }
  });

  return segments;
}

export function buildSummaryAnnouncementText(
  newsletter: NewsletterItem,
  index: number,
  total: number,
  language: LanguageCode
): string {
  const pos = index + 1;
  const sender = newsletter.senderName || 'Newsletter';
  const title = newsletter.subject || 'Untitled newsletter';

  if (language === 'en') {
    return `Newsletter ${pos} of ${total}: ${title}, from ${sender}.`;
  }
  if (language === 'hi') {
    return `न्यूज़लेटर ${pos}, कुल ${total} में से: ${sender} की ओर से — ${title}।`;
  }
  if (language === 'hinglish') {
    return `Newsletter ${pos} of ${total}: ${sender} ki taraf se — ${title}.`;
  }
  return `${sender} — ${title}.`;
}
