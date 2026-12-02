import { useCallback, useEffect, useRef, useState } from 'react';
import type { GmailEmailItem, LanguageCode } from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';
import {
  DEFAULT_SPEECH_RATE,
  normalizeSpeechRate,
  stopSpeaking,
  unlockAudioPlayback,
} from './voiceService';
import {
  NewsletterTtsError,
  analyzeNewsletterHtmlDom,
  fetchNewsletterSectionAudioBlobUrl,
  isNewsletterTtsInCooldown,
  isSkippableAudioBoilerplate,
  speakSectionViaBrowserFallback,
  splitPlainNewsletterParagraphs,
  stopBrowserSpeechFallback,
  translateNewsletterSections,
} from './newsletterAudioService';

export interface GmailAudioSection {
  index: number;
  kind: 'subject' | 'body';
  bodyBlockIndex: number | null;
  text: string;
}

export type GmailPlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused';
export type GmailPlaybackMode = 'preview' | 'full';

export function extractGmailEmailSections(
  email: GmailEmailItem,
  mode: GmailPlaybackMode
): GmailAudioSection[] {
  const sections: GmailAudioSection[] = [];
  const cleanSubject = email.subject.replace(/\s+/g, ' ').trim();
  const cleanSender = email.senderName.replace(/\s+/g, ' ').trim();

  if (mode === 'preview') {
    const subjectIntro = cleanSender
      ? `Email from ${cleanSender}. Subject: ${cleanSubject || 'No subject'}.`
      : `Subject: ${cleanSubject || 'No subject'}.`;
    sections.push({
      index: 0,
      kind: 'subject',
      bodyBlockIndex: null,
      text: subjectIntro,
    });

    const previewBody = (email.snippet || email.textBody || '').replace(/\s+/g, ' ').trim();
    const summaryParts = [email.extractedInfo ? `Key detail: ${email.extractedInfo}.` : '', previewBody]
      .filter(Boolean)
      .join(' ')
      .trim();

    if (summaryParts) {
      sections.push({
        index: 1,
        kind: 'body',
        bodyBlockIndex: 0,
        text: summaryParts.slice(0, 600),
      });
    }
    return sections;
  }

  // Full email reading mode
  if (cleanSubject) {
    sections.push({
      index: 0,
      kind: 'subject',
      bodyBlockIndex: null,
      text: cleanSender ? `Email from ${cleanSender}. ${cleanSubject}` : cleanSubject,
    });
  }

  let bodyTexts: Array<{ blockIndex: number; text: string }> = [];

  if (email.htmlBody) {
    const { analysis } = analyzeNewsletterHtmlDom(email.htmlBody);
    bodyTexts = analysis.blocks;
  }

  if (bodyTexts.length === 0) {
    const plain = (email.textBody || email.snippet || '').trim();
    const paragraphs = splitPlainNewsletterParagraphs(plain);
    bodyTexts = paragraphs
      .filter((t) => !isSkippableAudioBoilerplate(t))
      .map((text, idx) => ({ blockIndex: idx, text }));
  }

  for (const block of bodyTexts) {
    sections.push({
      index: sections.length,
      kind: 'body',
      bodyBlockIndex: block.blockIndex,
      text: block.text,
    });
  }

  return sections;
}

export function useGmailAudioPlayer(options?: {
  defaultLanguage?: LanguageCode;
  defaultSpeechRate?: number;
  onChangeLanguage?: (lang: LanguageCode) => void;
}) {
  const defaultLanguage = options?.defaultLanguage ?? 'hinglish';
  const defaultSpeechRate = options?.defaultSpeechRate ?? DEFAULT_SPEECH_RATE;
  const onChangeLanguage = options?.onChangeLanguage;

  const [listenLanguage, setListenLanguage] = useState<LanguageCode>(defaultLanguage);
  const [playbackRate, setPlaybackRateState] = useState<number>(() =>
    normalizeSpeechRate(defaultSpeechRate)
  );
  const [playingEmailId, setPlayingEmailId] = useState<string | null>(null);
  const [playbackStatus, setPlaybackStatus] = useState<GmailPlaybackStatus>('idle');
  const [playbackMode, setPlaybackMode] = useState<GmailPlaybackMode | null>(null);
  const [activeSectionIndex, setActiveSectionIndex] = useState<number | null>(null);
  const [activeSections, setActiveSections] = useState<GmailAudioSection[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [audioError, setAudioError] = useState<string | null>(null);

  useEffect(() => {
    setListenLanguage(defaultLanguage);
  }, [defaultLanguage]);

  useEffect(() => {
    setPlaybackRateState(normalizeSpeechRate(defaultSpeechRate));
  }, [defaultSpeechRate]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const runIdRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const playbackRateRef = useRef<number>(playbackRate);
  const playbackBackendRef = useRef<'ai' | 'browser' | null>(null);
  const activeTranslatedRef = useRef<string[]>([]);
  const activeEmailRef = useRef<GmailEmailItem | null>(null);
  const activeLangRef = useRef<LanguageCode>(listenLanguage);
  const activeModeRef = useRef<GmailPlaybackMode>('preview');
  const currentIndexRef = useRef<number>(0);

  const translationCacheRef = useRef<Map<string, string[]>>(new Map());
  const audioUrlCacheRef = useRef<Map<string, string>>(new Map());
  const pendingAudioRequestsRef = useRef<Map<string, Promise<string>>>(new Map());

  useEffect(() => {
    playbackRateRef.current = playbackRate;
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.defaultPlaybackRate = playbackRate;
    }
  }, [playbackRate]);

  const cleanupCurrentAudioElement = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
      audioRef.current = null;
    }
    stopBrowserSpeechFallback();
    playbackBackendRef.current = null;
  }, []);

  const stop = useCallback(() => {
    runIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    cleanupCurrentAudioElement();
    setPlayingEmailId(null);
    setPlaybackStatus('idle');
    setPlaybackMode(null);
    setActiveSectionIndex(null);
    setActiveSections([]);
    setStatusMessage('');
    setAudioError(null);
    activeEmailRef.current = null;
  }, [cleanupCurrentAudioElement]);

  const revokeAllAudioUrls = useCallback(() => {
    for (const url of audioUrlCacheRef.current.values()) {
      URL.revokeObjectURL(url);
    }
    audioUrlCacheRef.current.clear();
    pendingAudioRequestsRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      stop();
      revokeAllAudioUrls();
    };
  }, [stop, revokeAllAudioUrls]);

  const getOrFetchAudioUrl = useCallback(
    async (
      emailId: string,
      mode: GmailPlaybackMode,
      text: string,
      lang: LanguageCode,
      sectionIndex: number,
      signal?: AbortSignal
    ): Promise<string> => {
      const cacheKey = `${emailId}::${mode}::${lang}::${sectionIndex}`;
      const existing = audioUrlCacheRef.current.get(cacheKey);
      if (existing) return existing;

      const inflight = pendingAudioRequestsRef.current.get(cacheKey);
      if (inflight) return inflight;

      const request = fetchNewsletterSectionAudioBlobUrl(text, lang, signal)
        .then((url) => {
          const cache = audioUrlCacheRef.current;
          if (!cache.has(cacheKey) && cache.size >= 30) {
            const oldestKey = cache.keys().next().value;
            if (oldestKey !== undefined) {
              const oldestUrl = cache.get(oldestKey);
              if (oldestUrl) URL.revokeObjectURL(oldestUrl);
              cache.delete(oldestKey);
            }
          }
          cache.set(cacheKey, url);
          pendingAudioRequestsRef.current.delete(cacheKey);
          return url;
        })
        .catch((err) => {
          pendingAudioRequestsRef.current.delete(cacheKey);
          throw err;
        });

      pendingAudioRequestsRef.current.set(cacheKey, request);
      return request;
    },
    []
  );

  const playSectionAtIndex = useCallback(
    async (
      runId: number,
      emailId: string,
      mode: GmailPlaybackMode,
      sectionIndex: number,
      translatedTexts: string[],
      lang: LanguageCode,
      signal: AbortSignal
    ) => {
      if (runIdRef.current !== runId) return;

      if (sectionIndex >= translatedTexts.length) {
        cleanupCurrentAudioElement();
        setPlayingEmailId(null);
        setPlaybackStatus('idle');
        setPlaybackMode(null);
        setActiveSectionIndex(null);
        setStatusMessage('');
        return;
      }

      currentIndexRef.current = sectionIndex;
      setActiveSectionIndex(sectionIndex);
      const sectionText = translatedTexts[sectionIndex] ?? '';
      if (!sectionText.trim()) {
        await playSectionAtIndex(
          runId,
          emailId,
          mode,
          sectionIndex + 1,
          translatedTexts,
          lang,
          signal
        );
        return;
      }

      const langShort =
        SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.name ?? 'Selected language';
      const cacheKey = `${emailId}::${mode}::${lang}::${sectionIndex}`;
      if (!audioUrlCacheRef.current.has(cacheKey) && !isNewsletterTtsInCooldown()) {
        setPlaybackStatus('loading');
        setStatusMessage(`Preparing ${langShort} voice...`);
      }

      try {
        const audioUrl = await getOrFetchAudioUrl(
          emailId,
          mode,
          sectionText,
          lang,
          sectionIndex,
          signal
        );
        if (runIdRef.current !== runId || signal.aborted) return;

        cleanupCurrentAudioElement();
        const audio = new Audio(audioUrl);
        audio.defaultPlaybackRate = playbackRateRef.current;
        audio.playbackRate = playbackRateRef.current;
        audioRef.current = audio;
        playbackBackendRef.current = 'ai';

        audio.onended = () => {
          if (runIdRef.current !== runId) return;
          void playSectionAtIndex(
            runId,
            emailId,
            mode,
            sectionIndex + 1,
            translatedTexts,
            lang,
            signal
          );
        };

        audio.onerror = () => {
          if (runIdRef.current !== runId) return;
          setAudioError('Audio playback hit an error on this email.');
          cleanupCurrentAudioElement();
          setPlayingEmailId(null);
          setPlaybackStatus('idle');
          setActiveSectionIndex(null);
          setStatusMessage('');
        };

        setPlaybackStatus('playing');
        setStatusMessage(`Playing in ${langShort}`);
        await audio.play();
      } catch (err) {
        if (runIdRef.current !== runId || signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;

        const isQuotaErr = err instanceof NewsletterTtsError && err.isQuotaExceeded;

        cleanupCurrentAudioElement();
        playbackBackendRef.current = 'browser';
        setPlaybackStatus('playing');
        setStatusMessage(`Playing in ${langShort} (device voice)`);

        const started = speakSectionViaBrowserFallback({
          text: sectionText,
          language: lang,
          speechRate: playbackRateRef.current,
          onEnd: () => {
            if (runIdRef.current !== runId) return;
            void playSectionAtIndex(
              runId,
              emailId,
              mode,
              sectionIndex + 1,
              translatedTexts,
              lang,
              signal
            );
          },
          onError: () => {
            if (runIdRef.current !== runId) return;
            setAudioError(
              isQuotaErr
                ? 'AI voice quota reached and no device voices are available right now.'
                : 'Voice playback is not available in this browser.'
            );
            cleanupCurrentAudioElement();
            setPlayingEmailId(null);
            setPlaybackStatus('idle');
            setActiveSectionIndex(null);
            setStatusMessage('');
          },
        });

        if (!started) {
          setAudioError('Voice playback could not be started on this device.');
          cleanupCurrentAudioElement();
          setPlayingEmailId(null);
          setPlaybackStatus('idle');
          setActiveSectionIndex(null);
          setStatusMessage('');
        }
      }
    },
    [cleanupCurrentAudioElement, getOrFetchAudioUrl]
  );

  const startEmailAudio = useCallback(
    async (
      email: GmailEmailItem,
      mode: GmailPlaybackMode = 'preview',
      targetLangOverride?: LanguageCode,
      startFromIndex: number = 0
    ) => {
      const targetLang = targetLangOverride ?? listenLanguage;
      const sections = extractGmailEmailSections(email, mode);
      if (sections.length === 0) {
        setAudioError('No readable text found in this email.');
        return;
      }

      stopSpeaking();
      unlockAudioPlayback();
      const runId = runIdRef.current + 1;
      runIdRef.current = runId;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      cleanupCurrentAudioElement();
      activeEmailRef.current = email;
      activeModeRef.current = mode;
      activeLangRef.current = targetLang;
      setPlayingEmailId(email.id);
      setPlaybackMode(mode);
      setActiveSections(sections);
      setAudioError(null);
      setPlaybackStatus('loading');
      const safeStart = Math.max(0, Math.min(startFromIndex, sections.length - 1));
      setActiveSectionIndex(safeStart);
      currentIndexRef.current = safeStart;

      const langName = SUPPORTED_LANGUAGES.find((l) => l.code === targetLang)?.name ?? 'Hindi';
      setStatusMessage(
        targetLang === 'en'
          ? 'Preparing audio...'
          : `Translating email into ${langName}...`
      );

      const cacheKey = `${email.id}::${mode}::${targetLang}`;
      let translatedTexts = translationCacheRef.current.get(cacheKey);

      if (!translatedTexts) {
        const rawTexts = sections.map((s) => s.text);
        try {
          const result = await translateNewsletterSections(
            rawTexts,
            targetLang,
            controller.signal
          );
          if (runIdRef.current !== runId || controller.signal.aborted) return;
          translatedTexts = result.translatedSections;
          translationCacheRef.current.set(cacheKey, translatedTexts);
        } catch (err) {
          if (runIdRef.current !== runId || controller.signal.aborted) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;
          translatedTexts = rawTexts;
          if (targetLang !== 'en') {
            setAudioError(`Could not translate to ${langName}; reading original email text.`);
          }
        }
      }

      activeTranslatedRef.current = translatedTexts;
      await playSectionAtIndex(
        runId,
        email.id,
        mode,
        safeStart,
        translatedTexts,
        targetLang,
        controller.signal
      );
    },
    [cleanupCurrentAudioElement, listenLanguage, playSectionAtIndex]
  );

  const pauseOrResume = useCallback(() => {
    if (playbackStatus === 'playing') {
      if (playbackBackendRef.current === 'ai' && audioRef.current) {
        audioRef.current.pause();
      } else {
        stopBrowserSpeechFallback();
      }
      setPlaybackStatus('paused');
      const langShort =
        SUPPORTED_LANGUAGES.find((l) => l.code === activeLangRef.current)?.name ?? 'Audio';
      setStatusMessage(`Paused · ${langShort}`);
      return;
    }

    if (playbackStatus === 'paused' && activeEmailRef.current) {
      unlockAudioPlayback();
      if (playbackBackendRef.current === 'ai' && audioRef.current) {
        audioRef.current.playbackRate = playbackRateRef.current;
        setPlaybackStatus('playing');
        const langShort =
          SUPPORTED_LANGUAGES.find((l) => l.code === activeLangRef.current)?.name ?? 'Audio';
        setStatusMessage(`Playing in ${langShort}`);
        void audioRef.current.play().catch(() => {
          setAudioError('Unable to resume audio playback.');
          stop();
        });
      } else {
        const runId = runIdRef.current;
        const signal = abortControllerRef.current?.signal ?? new AbortController().signal;
        void playSectionAtIndex(
          runId,
          activeEmailRef.current.id,
          activeModeRef.current,
          currentIndexRef.current,
          activeTranslatedRef.current,
          activeLangRef.current,
          signal
        );
      }
    }
  }, [playbackStatus, playSectionAtIndex, stop]);

  const changeLanguage = useCallback(
    (nextLang: LanguageCode) => {
      setListenLanguage(nextLang);
      onChangeLanguage?.(nextLang);
      if (playbackStatus !== 'idle' && activeEmailRef.current) {
        void startEmailAudio(
          activeEmailRef.current,
          activeModeRef.current,
          nextLang,
          currentIndexRef.current
        );
      }
    },
    [onChangeLanguage, playbackStatus, startEmailAudio]
  );

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(normalizeSpeechRate(rate));
  }, []);

  const activeBodyBlockIndex =
    playbackStatus !== 'idle' &&
    activeSectionIndex !== null &&
    activeSections[activeSectionIndex]?.kind === 'body'
      ? activeSections[activeSectionIndex].bodyBlockIndex
      : null;

  const isSubjectHighlighted =
    playbackStatus !== 'idle' &&
    activeSectionIndex !== null &&
    activeSections[activeSectionIndex]?.kind === 'subject';

  return {
    listenLanguage,
    playbackRate,
    playingEmailId,
    playbackStatus,
    playbackMode,
    activeSectionIndex,
    activeSections,
    activeBodyBlockIndex,
    isSubjectHighlighted,
    statusMessage,
    audioError,
    startEmailAudio,
    pauseOrResume,
    stop,
    changeLanguage,
    setPlaybackRate,
  };
}
