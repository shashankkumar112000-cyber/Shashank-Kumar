import type { LanguageCode } from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function createSpeechRecognizer(language: LanguageCode): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const recognizer = new Ctor();
  const langConfig = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  recognizer.lang = langConfig?.speechLang ?? 'hi-IN';
  recognizer.continuous = true;
  recognizer.interimResults = true;
  return recognizer;
}

type SpeechSource = 'standalone' | 'digest' | null;

let activeSpeechSource: SpeechSource = null;
let standaloneSpeechNonce = 0;
let digestSpeechNonce = 0;
const standaloneStartListeners = new Set<() => void>();

// Shared HTMLAudioElement unlocked during user click gesture so async /api/tts playback
// is never blocked by browser autoplay policies across Chrome, Safari, Firefox, or iframes.
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
let sharedAudioEl: HTMLAudioElement | null = null;
let audioUnlocked = false;
let activeFetchController: AbortController | null = null;
let pendingBrowserSpeakTimer: number | null = null;
let activeBrowserUtterance: SpeechSynthesisUtterance | null = null;
let activeWatchdogTimer: number | null = null;

// LRU audio Blob URL cache for instant repeat / prefetched sentence transitions
const MAX_TTS_CACHE_SIZE = 40;
const ttsBlobUrlCache = new Map<string, string>();
const ttsInflightCache = new Map<string, Promise<string>>();

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function subscribeStandaloneSpeechStart(listener: () => void): () => void {
  standaloneStartListeners.add(listener);
  return () => {
    standaloneStartListeners.delete(listener);
  };
}

export function unlockAudioPlayback(): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = 'auto';
  }
  if (audioUnlocked) return;

  try {
    sharedAudioEl.muted = true;
    sharedAudioEl.src = SILENT_WAV_DATA_URI;
    const playPromise = sharedAudioEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          audioUnlocked = true;
          if (sharedAudioEl && sharedAudioEl.src === SILENT_WAV_DATA_URI) {
            sharedAudioEl.pause();
            sharedAudioEl.muted = false;
          }
        })
        .catch(() => {
          if (sharedAudioEl) {
            sharedAudioEl.muted = false;
          }
        });
    }
  } catch {
    if (sharedAudioEl) {
      sharedAudioEl.muted = false;
    }
  }
}

function clearPendingBrowserTimers(): void {
  if (pendingBrowserSpeakTimer !== null) {
    window.clearTimeout(pendingBrowserSpeakTimer);
    pendingBrowserSpeakTimer = null;
  }
  if (activeWatchdogTimer !== null) {
    window.clearTimeout(activeWatchdogTimer);
    activeWatchdogTimer = null;
  }
}

function stopAudioAndRequests(): void {
  clearPendingBrowserTimers();

  if (activeFetchController) {
    activeFetchController.abort();
    activeFetchController = null;
  }

  if (sharedAudioEl) {
    sharedAudioEl.onended = null;
    sharedAudioEl.onerror = null;
    sharedAudioEl.onplay = null;
    try {
      sharedAudioEl.pause();
      if (sharedAudioEl.src && sharedAudioEl.src !== SILENT_WAV_DATA_URI) {
        sharedAudioEl.removeAttribute('src');
        sharedAudioEl.load();
      }
    } catch {
      // ignore element reset errors
    }
  }

  activeBrowserUtterance = null;
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel errors
    }
  }
}

export function stopSpeaking(): void {
  // Preserve active Personalised Audio Digest playback during screen navigation/unmount.
  if (activeSpeechSource === 'digest') {
    return;
  }
  standaloneSpeechNonce += 1;
  activeSpeechSource = null;
  stopAudioAndRequests();
}

export function stopDigestSpeech(): void {
  digestSpeechNonce += 1;
  if (activeSpeechSource === 'digest') {
    activeSpeechSource = null;
    stopAudioAndRequests();
  }
}

export const MIN_SPEECH_RATE = 0.5;
export const MAX_SPEECH_RATE = 3.0;
export const SPEECH_RATE_STEP = 0.25;
export const DEFAULT_SPEECH_RATE = 1.0;

export function normalizeSpeechRate(rate: number): number {
  if (!Number.isFinite(rate)) return DEFAULT_SPEECH_RATE;
  const clamped = Math.min(MAX_SPEECH_RATE, Math.max(MIN_SPEECH_RATE, rate));
  const snapped = Math.round(clamped / SPEECH_RATE_STEP) * SPEECH_RATE_STEP;
  return Number(snapped.toFixed(2));
}

export function formatSpeechRate(rate: number): string {
  const normalized = normalizeSpeechRate(rate);
  return Math.round(normalized * 100) % 50 === 0
    ? normalized.toFixed(1)
    : normalized.toFixed(2);
}

function cleanSpeechText(text: string): string {
  return text.replace(/[*#_`]/g, ' ').replace(/\s+/g, ' ').trim();
}

function resolveBestVoice(targetLang: string, languageCode: LanguageCode): SpeechSynthesisVoice | undefined {
  if (!isSpeechSynthesisSupported()) return undefined;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return undefined;

  const lowerTarget = targetLang.toLowerCase();
  const baseLang = lowerTarget.split('-')[0];

  // Prefer local OS voices over remote network voices (Chrome remote voices frequently stall silently in iframes)
  return (
    voices.find((v) => v.lang.toLowerCase() === lowerTarget && v.localService) ||
    voices.find((v) => v.lang.toLowerCase() === lowerTarget) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(`${baseLang}-`) && v.localService) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(baseLang)) ||
    (languageCode === 'hinglish'
      ? voices.find((v) => v.lang.toLowerCase() === 'en-in' && v.localService) ||
        voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en') && v.localService) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'))
      : undefined) ||
    voices.find((v) => v.lang.toLowerCase().endsWith('-in') && v.localService) ||
    voices.find((v) => v.localService) ||
    voices[0]
  );
}

function waitForVoices(maxWaitMs = 200): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSynthesisSupported()) return Promise.resolve([]);
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', onVoicesChanged);
      resolve(window.speechSynthesis.getVoices());
    };
    const onVoicesChanged = () => finish();
    window.speechSynthesis.addEventListener?.('voiceschanged', onVoicesChanged);
    window.setTimeout(finish, maxWaitMs);
  });
}

function saveToTtsCache(key: string, url: string): void {
  if (ttsBlobUrlCache.has(key)) {
    ttsBlobUrlCache.delete(key);
  }
  ttsBlobUrlCache.set(key, url);
  while (ttsBlobUrlCache.size > MAX_TTS_CACHE_SIZE) {
    const oldestKey = ttsBlobUrlCache.keys().next().value;
    if (!oldestKey) break;
    const oldestUrl = ttsBlobUrlCache.get(oldestKey);
    ttsBlobUrlCache.delete(oldestKey);
    if (oldestUrl) {
      URL.revokeObjectURL(oldestUrl);
    }
  }
}

let serverTtsCooldownUntilMs = 0;

class ServerTtsError extends Error {
  status: number;
  isQuotaExceeded: boolean;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, isQuotaExceeded = false, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.isQuotaExceeded = isQuotaExceeded;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function fetchServerTtsBlobUrl(
  cleanText: string,
  language: LanguageCode,
  signal?: AbortSignal
): Promise<string> {
  const cacheKey = `${language}::${cleanText}`;
  const cached = ttsBlobUrlCache.get(cacheKey);
  if (cached) return cached;

  if (Date.now() < serverTtsCooldownUntilMs) {
    throw new ServerTtsError(
      'Free-tier Gemini AI voice limit reached. Add a billing-enabled API key in Settings > Secrets or retry later.',
      429,
      true,
      Math.ceil((serverTtsCooldownUntilMs - Date.now()) / 1000)
    );
  }

  const inflight = ttsInflightCache.get(cacheKey);
  if (inflight) return inflight;

  const langOption = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  const languageName = langOption?.name ?? 'Hinglish';

  const request = (async () => {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText,
        language,
        languageName,
      }),
      signal,
    });

    if (!res.ok) {
      let errorMsg = `TTS failed (${res.status})`;
      let isQuota = res.status === 429;
      let retryAfter = 60;
      try {
        const errBody = (await res.json()) as {
          error?: string;
          isQuotaExceeded?: boolean;
          retryAfterSeconds?: number;
        };
        if (errBody.error) errorMsg = errBody.error;
        if (errBody.isQuotaExceeded) isQuota = true;
        if (typeof errBody.retryAfterSeconds === 'number' && errBody.retryAfterSeconds > 0) {
          retryAfter = errBody.retryAfterSeconds;
        }
      } catch {
        // ignore JSON parse error
      }
      if (res.status === 429 || res.status === 503 || isQuota) {
        const cooldownSec = Math.max(60, Math.min(retryAfter, 3600));
        serverTtsCooldownUntilMs = Date.now() + cooldownSec * 1000;
      }
      throw new ServerTtsError(errorMsg, res.status, isQuota, retryAfter);
    }

    const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
    if (!data.audioBase64) {
      throw new ServerTtsError('Missing audio payload', 502);
    }

    const binary = atob(data.audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
    const blobUrl = URL.createObjectURL(blob);
    saveToTtsCache(cacheKey, blobUrl);
    return blobUrl;
  })();

  ttsInflightCache.set(cacheKey, request);
  try {
    return await request;
  } finally {
    ttsInflightCache.delete(cacheKey);
  }
}

export function prefetchDigestSpeech(_text: string, _language: LanguageCode): void {
  // Warm browser speech voices without issuing extra /api/tts requests against rate limits
  void waitForVoices(100);
}

async function playAudioBlobUrl(params: {
  blobUrl: string;
  speechRate: number;
  volume: number;
  isCurrent: () => boolean;
  onStart?: () => void;
  onComplete: () => void;
  onError: () => void;
}): Promise<void> {
  if (!params.isCurrent()) return;
  if (typeof Audio === 'undefined') {
    params.onError();
    return;
  }

  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = 'auto';
  }

  const audio = sharedAudioEl;
  audio.onended = null;
  audio.onerror = null;
  audio.onplay = null;
  try {
    audio.pause();
  } catch {
    // ignore
  }

  const rate = normalizeSpeechRate(params.speechRate);
  const clampedVol = Math.min(1, Math.max(0.1, Number.isFinite(params.volume) ? params.volume : 1));

  let settled = false;

  audio.muted = false;
  audio.volume = clampedVol;
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
  audio.src = params.blobUrl;

  audio.onplay = () => {
    if (!params.isCurrent() || settled) return;
    audio.playbackRate = rate;
    audioUnlocked = true;
    params.onStart?.();
  };

  audio.onended = () => {
    if (!params.isCurrent() || settled) return;
    settled = true;
    params.onComplete();
  };

  audio.onerror = () => {
    if (!params.isCurrent() || settled) return;
    settled = true;
    params.onError();
  };

  try {
    await audio.play();
    if (!params.isCurrent()) {
      audio.pause();
      return;
    }
    audio.playbackRate = rate;
    audioUnlocked = true;
  } catch {
    if (!params.isCurrent() || settled) return;
    settled = true;
    params.onError();
  }
}

async function speakViaBrowserSynthesis(params: {
  cleanText: string;
  language: LanguageCode;
  speechRate: number;
  volume: number;
  prefetchedVoices?: SpeechSynthesisVoice[];
  isCurrent: () => boolean;
  onStart?: () => void;
  onComplete: () => void;
  onError: (reason: string) => void;
}): Promise<void> {
  if (!isSpeechSynthesisSupported()) {
    params.onError('Voice playback is not supported in this browser.');
    return;
  }

  const synth = window.speechSynthesis;
  try {
    synth.cancel();
  } catch {
    // ignore
  }

  const voices =
    params.prefetchedVoices && params.prefetchedVoices.length > 0
      ? params.prefetchedVoices
      : await waitForVoices(220);
  if (!params.isCurrent()) return;

  if (voices.length === 0) {
    params.onError('No speech voices are available in this browser.');
    return;
  }

  // Wait 60ms after cancel() to avoid Chromium's synchronous cancel()+speak() silent drop bug
  await new Promise<void>((resolve) => {
    pendingBrowserSpeakTimer = window.setTimeout(() => {
      pendingBrowserSpeakTimer = null;
      resolve();
    }, 60);
  });

  if (!params.isCurrent()) return;

  const utterance = new SpeechSynthesisUtterance(params.cleanText);
  const langConfig = SUPPORTED_LANGUAGES.find((l) => l.code === params.language);
  const targetLang = langConfig?.ttsLang ?? 'hi-IN';
  utterance.lang = targetLang;
  utterance.rate = normalizeSpeechRate(params.speechRate);
  utterance.pitch = 1.0;
  utterance.volume = Math.min(1, Math.max(0.1, Number.isFinite(params.volume) ? params.volume : 1));

  const bestVoice = resolveBestVoice(targetLang, params.language);
  if (bestVoice) {
    utterance.voice = bestVoice;
  }

  // Retain module-level reference so Chrome GC cannot drop onend mid-playback
  activeBrowserUtterance = utterance;

  let started = false;
  let settled = false;

  utterance.onstart = () => {
    if (!params.isCurrent() || settled) return;
    started = true;
    if (activeWatchdogTimer !== null) {
      window.clearTimeout(activeWatchdogTimer);
      activeWatchdogTimer = null;
    }
    params.onStart?.();
  };

  utterance.onend = () => {
    if (!params.isCurrent() || settled) return;
    settled = true;
    clearPendingBrowserTimers();
    if (activeBrowserUtterance === utterance) {
      activeBrowserUtterance = null;
    }
    params.onComplete();
  };

  utterance.onerror = (event) => {
    if (!params.isCurrent() || settled) return;
    settled = true;
    clearPendingBrowserTimers();
    if (activeBrowserUtterance === utterance) {
      activeBrowserUtterance = null;
    }
    const errCode = (event as SpeechSynthesisErrorEvent | undefined)?.error ?? '';
    if (errCode === 'canceled' || errCode === 'interrupted') {
      return;
    }
    params.onError('Browser speech playback failed.');
  };

  try {
    if (synth.paused) {
      synth.resume();
    }
    synth.speak(utterance);
  } catch {
    settled = true;
    clearPendingBrowserTimers();
    activeBrowserUtterance = null;
    params.onError('Could not start voice playback in this browser.');
    return;
  }

  // Watchdog: if Chrome silently hangs without firing onstart within 2.5s, abort cleanly instead of staying stuck
  activeWatchdogTimer = window.setTimeout(() => {
    activeWatchdogTimer = null;
    if (!params.isCurrent() || settled || started) return;
    settled = true;
    activeBrowserUtterance = null;
    try {
      synth.cancel();
    } catch {
      // ignore
    }
    params.onError('Voice playback did not start in this browser.');
  }, 2500);
}

export function speakText(
  text: string,
  language: LanguageCode,
  speechRate: number = DEFAULT_SPEECH_RATE,
  onStart?: () => void,
  onEnd?: () => void,
  volume: number = 1.0
): boolean {
  const cleanText = cleanSpeechText(text);
  if (!cleanText) {
    onEnd?.();
    return false;
  }

  unlockAudioPlayback();

  // If digest is currently active, notify listeners so digest pauses cleanly
  if (activeSpeechSource === 'digest') {
    digestSpeechNonce += 1;
  }
  standaloneStartListeners.forEach((cb) => cb());

  const myNonce = ++standaloneSpeechNonce;
  activeSpeechSource = 'standalone';
  stopAudioAndRequests();

  const controller = new AbortController();
  activeFetchController = controller;
  const isCurrent = () => activeSpeechSource === 'standalone' && standaloneSpeechNonce === myNonce;

  let notifiedStart = false;
  const notifyStartOnce = () => {
    if (!notifiedStart && isCurrent()) {
      notifiedStart = true;
      onStart?.();
    }
  };

  let ended = false;
  const finishOnce = () => {
    if (ended) return;
    ended = true;
    if (isCurrent()) {
      activeSpeechSource = null;
    }
    onEnd?.();
  };

  notifyStartOnce();

  void (async () => {
    const fallbackToServerTts = async () => {
      if (!isCurrent() || controller.signal.aborted) return;
      try {
        const blobUrl = await fetchServerTtsBlobUrl(cleanText, language, controller.signal);
        if (!isCurrent() || controller.signal.aborted) return;
        if (activeFetchController === controller) {
          activeFetchController = null;
        }
        await playAudioBlobUrl({
          blobUrl,
          speechRate,
          volume,
          isCurrent,
          onStart: notifyStartOnce,
          onComplete: finishOnce,
          onError: finishOnce,
        });
      } catch (err) {
        if (!isCurrent() || controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (activeFetchController === controller) {
          activeFetchController = null;
        }
        finishOnce();
      }
    };

    const voices = await waitForVoices(220);
    if (!isCurrent() || controller.signal.aborted) return;

    if (voices.length > 0) {
      await speakViaBrowserSynthesis({
        cleanText,
        language,
        speechRate,
        volume,
        prefetchedVoices: voices,
        isCurrent,
        onStart: notifyStartOnce,
        onComplete: finishOnce,
        onError: () => {
          void fallbackToServerTts();
        },
      });
      return;
    }

    await fallbackToServerTts();
  })();

  return true;
}

export function speakDigestText(params: {
  text: string;
  language: LanguageCode;
  speechRate: number;
  onStart?: () => void;
  onComplete: () => void;
  onError: (reason: string) => void;
}): () => void {
  const cleanText = cleanSpeechText(params.text);
  if (!cleanText) {
    params.onComplete();
    return () => {};
  }

  unlockAudioPlayback();

  const myNonce = ++digestSpeechNonce;
  activeSpeechSource = 'digest';
  stopAudioAndRequests();

  const controller = new AbortController();
  activeFetchController = controller;
  let settled = false;

  const isCurrent = () =>
    !settled && activeSpeechSource === 'digest' && digestSpeechNonce === myNonce;

  const completeOnce = () => {
    if (!isCurrent()) return;
    settled = true;
    if (activeSpeechSource === 'digest') {
      activeSpeechSource = null;
    }
    params.onComplete();
  };

  const failOnce = (reason: string) => {
    if (!isCurrent()) return;
    settled = true;
    if (activeSpeechSource === 'digest') {
      activeSpeechSource = null;
    }
    params.onError(reason);
  };

  void (async () => {
    const fallbackToServerTts = async (browserReason?: string) => {
      if (!isCurrent() || controller.signal.aborted) return;
      try {
        const blobUrl = await fetchServerTtsBlobUrl(
          cleanText,
          params.language,
          controller.signal
        );
        if (!isCurrent() || controller.signal.aborted) return;
        if (activeFetchController === controller) {
          activeFetchController = null;
        }

        await playAudioBlobUrl({
          blobUrl,
          speechRate: params.speechRate,
          volume: 1.0,
          isCurrent,
          onStart: params.onStart,
          onComplete: completeOnce,
          onError: () =>
            failOnce(browserReason || 'Audio playback could not start in this browser.'),
        });
      } catch (err) {
        if (!isCurrent() || controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (activeFetchController === controller) {
          activeFetchController = null;
        }
        const message =
          err instanceof ServerTtsError && err.isQuotaExceeded
            ? 'Free-tier Gemini AI voice limit reached and no device voice could play this item. Add a billing-enabled API key in Settings > Secrets or retry later.'
            : browserReason ||
              (err instanceof Error ? err.message : 'Voice playback is unavailable.');
        failOnce(message);
      }
    };

    const voices = await waitForVoices(220);
    if (!isCurrent() || controller.signal.aborted) return;

    if (voices.length > 0) {
      await speakViaBrowserSynthesis({
        cleanText,
        language: params.language,
        speechRate: params.speechRate,
        volume: 1.0,
        prefetchedVoices: voices,
        isCurrent,
        onStart: params.onStart,
        onComplete: completeOnce,
        onError: (reason) => {
          void fallbackToServerTts(reason);
        },
      });
      return;
    }

    await fallbackToServerTts('No device speech voices found in this browser.');
  })();

  return () => {
    settled = true;
    controller.abort();
    if (digestSpeechNonce === myNonce) {
      digestSpeechNonce += 1;
      if (activeSpeechSource === 'digest') {
        activeSpeechSource = null;
      }
      stopAudioAndRequests();
    }
  };
}
