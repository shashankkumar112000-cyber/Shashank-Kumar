import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Globe,
  Loader2,
  Mail,
  Minus,
  Pause,
  Play,
  Plus,
  Square,
  Volume2,
} from 'lucide-react';
import type { LanguageCode, NewsletterItem } from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';
import {
  DEFAULT_SPEECH_RATE,
  MAX_SPEECH_RATE,
  MIN_SPEECH_RATE,
  SPEECH_RATE_STEP,
  formatSpeechRate,
  normalizeSpeechRate,
} from '../services/voiceService';
import {
  NewsletterTtsError,
  extractNewsletterSections,
  fetchNewsletterSectionAudioBlobUrl,
  getLanguageDisplayLabel,
  isNewsletterTtsInCooldown,
  speakSectionViaBrowserFallback,
  stopBrowserSpeechFallback,
  translateNewsletterSections,
} from '../services/newsletterAudioService';
import { SafeNewsletterContent } from './SafeNewsletterContent';

interface NewsletterDetailScreenProps {
  newsletter: NewsletterItem;
  onBack: () => void;
  defaultLanguage?: LanguageCode;
  defaultSpeechRate?: number;
}

type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused';

export const NewsletterDetailScreen: React.FC<NewsletterDetailScreenProps> = ({
  newsletter,
  onBack,
  defaultLanguage = 'hi',
  defaultSpeechRate = DEFAULT_SPEECH_RATE,
}) => {
  const [listenLanguage, setListenLanguage] = useState<LanguageCode>(defaultLanguage);
  const [playbackRate, setPlaybackRate] = useState<number>(() =>
    normalizeSpeechRate(defaultSpeechRate)
  );
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>('idle');
  const [activeSectionIndex, setActiveSectionIndex] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [audioError, setAudioError] = useState<string | null>(null);

  const sections = useMemo(() => extractNewsletterSections(newsletter), [newsletter]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackRunIdRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const playbackRateRef = useRef<number>(playbackRate);
  const playbackModeRef = useRef<'ai' | 'browser' | null>(null);
  const activeTranslatedSectionsRef = useRef<string[]>([]);
  const activeLangRef = useRef<LanguageCode>(listenLanguage);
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
    playbackModeRef.current = null;
  }, []);

  const stopPlayback = useCallback(() => {
    playbackRunIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    cleanupCurrentAudioElement();
    setPlaybackStatus('idle');
    setActiveSectionIndex(null);
    setStatusMessage('');
    setAudioError(null);
  }, [cleanupCurrentAudioElement]);

  const revokeAllAudioUrls = useCallback(() => {
    for (const url of audioUrlCacheRef.current.values()) {
      URL.revokeObjectURL(url);
    }
    audioUrlCacheRef.current.clear();
    pendingAudioRequestsRef.current.clear();
  }, []);

  // Reset cleanly when switching newsletters or unmounting
  useEffect(() => {
    stopPlayback();
    return () => {
      stopPlayback();
    };
  }, [newsletter.id, stopPlayback]);

  useEffect(() => {
    return () => {
      revokeAllAudioUrls();
    };
  }, [revokeAllAudioUrls]);

  const getOrFetchSectionAudioUrl = useCallback(
    async (
      text: string,
      lang: LanguageCode,
      sectionIndex: number,
      signal?: AbortSignal
    ): Promise<string> => {
      const cacheKey = `${newsletter.id}::${lang}::${sectionIndex}`;
      const existing = audioUrlCacheRef.current.get(cacheKey);
      if (existing) return existing;

      const inflight = pendingAudioRequestsRef.current.get(cacheKey);
      if (inflight) return inflight;

      const request = fetchNewsletterSectionAudioBlobUrl(text, lang, signal)
        .then((url) => {
          audioUrlCacheRef.current.set(cacheKey, url);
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
    [newsletter.id]
  );

  const playSectionAtIndex = useCallback(
    async (
      runId: number,
      sectionIndex: number,
      translatedTexts: string[],
      lang: LanguageCode,
      signal: AbortSignal
    ) => {
      if (playbackRunIdRef.current !== runId) return;

      if (sectionIndex >= translatedTexts.length) {
        cleanupCurrentAudioElement();
        setPlaybackStatus('idle');
        setActiveSectionIndex(null);
        setStatusMessage('');
        return;
      }

      currentIndexRef.current = sectionIndex;
      setActiveSectionIndex(sectionIndex);
      const sectionText = translatedTexts[sectionIndex] ?? '';
      if (!sectionText.trim()) {
        await playSectionAtIndex(runId, sectionIndex + 1, translatedTexts, lang, signal);
        return;
      }

      const langShort =
        SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.name ?? 'Selected language';

      const cacheKey = `${newsletter.id}::${lang}::${sectionIndex}`;
      const hasCachedAudio = audioUrlCacheRef.current.has(cacheKey);
      if (!hasCachedAudio && !isNewsletterTtsInCooldown()) {
        setPlaybackStatus('loading');
        setStatusMessage(`Preparing ${langShort} voice for section ${sectionIndex + 1}...`);
      }

      try {
        const audioUrl = await getOrFetchSectionAudioUrl(sectionText, lang, sectionIndex, signal);
        if (playbackRunIdRef.current !== runId || signal.aborted) return;

        cleanupCurrentAudioElement();
        const audio = new Audio(audioUrl);
        audio.defaultPlaybackRate = playbackRateRef.current;
        audio.playbackRate = playbackRateRef.current;
        audioRef.current = audio;
        playbackModeRef.current = 'ai';

        audio.onended = () => {
          if (playbackRunIdRef.current !== runId) return;
          void playSectionAtIndex(runId, sectionIndex + 1, translatedTexts, lang, signal);
        };

        audio.onerror = () => {
          if (playbackRunIdRef.current !== runId) return;
          setAudioError('Audio playback hit an error on this section.');
          stopPlayback();
        };

        setPlaybackStatus('playing');
        setStatusMessage(`Playing in ${langShort}`);
        await audio.play();
      } catch (err) {
        if (playbackRunIdRef.current !== runId || signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;

        const isQuotaErr = err instanceof NewsletterTtsError && err.isQuotaExceeded;

        // Clean browser SpeechSynthesis fallback if Gemini TTS is unavailable or in cooldown
        cleanupCurrentAudioElement();
        playbackModeRef.current = 'browser';
        setPlaybackStatus('playing');
        setStatusMessage(`Playing in ${langShort} (device voice)`);

        const started = speakSectionViaBrowserFallback({
          text: sectionText,
          language: lang,
          speechRate: playbackRateRef.current,
          onEnd: () => {
            if (playbackRunIdRef.current !== runId) return;
            void playSectionAtIndex(runId, sectionIndex + 1, translatedTexts, lang, signal);
          },
          onError: () => {
            if (playbackRunIdRef.current !== runId) return;
            setAudioError(
              isQuotaErr
                ? 'Free-tier Gemini AI voice limit reached and no device speech voices are available. Add a billing-enabled API key in Settings > Secrets or try again later.'
                : 'Voice playback is not available in this browser.'
            );
            stopPlayback();
          },
        });

        if (!started) {
          setAudioError(
            isQuotaErr
              ? 'Free-tier Gemini AI voice limit reached and device voice is unsupported here. Add a billing-enabled API key in Settings > Secrets.'
              : 'Voice playback could not be started on this device.'
          );
          stopPlayback();
        }
      }
    },
    [cleanupCurrentAudioElement, getOrFetchSectionAudioUrl, newsletter.id, stopPlayback]
  );

  const startListening = useCallback(
    async (targetLang: LanguageCode, startFromIndex: number = 0) => {
      if (sections.length === 0) {
        setAudioError('No readable text found in this newsletter.');
        return;
      }

      const runId = playbackRunIdRef.current + 1;
      playbackRunIdRef.current = runId;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      cleanupCurrentAudioElement();
      setAudioError(null);
      setPlaybackStatus('loading');
      const safeStartIdx = Math.max(0, Math.min(startFromIndex, sections.length - 1));
      setActiveSectionIndex(safeStartIdx);
      currentIndexRef.current = safeStartIdx;
      activeLangRef.current = targetLang;

      const langName = SUPPORTED_LANGUAGES.find((l) => l.code === targetLang)?.name ?? 'Hindi';
      setStatusMessage(
        targetLang === 'en'
          ? 'Preparing AI voice...'
          : `Translating newsletter into ${langName}...`
      );

      const cacheKey = `${newsletter.id}::${targetLang}`;
      let translatedTexts = translationCacheRef.current.get(cacheKey);

      if (!translatedTexts) {
        const rawTexts = sections.map((s) => s.text);
        try {
          const result = await translateNewsletterSections(
            rawTexts,
            targetLang,
            controller.signal
          );
          if (playbackRunIdRef.current !== runId || controller.signal.aborted) return;
          translatedTexts = result.translatedSections;
          translationCacheRef.current.set(cacheKey, translatedTexts);
        } catch (err) {
          if (playbackRunIdRef.current !== runId || controller.signal.aborted) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;
          translatedTexts = rawTexts;
          setAudioError(
            targetLang === 'en'
              ? null
              : `Could not translate to ${langName}; reading original newsletter text.`
          );
        }
      }

      activeTranslatedSectionsRef.current = translatedTexts;
      await playSectionAtIndex(runId, safeStartIdx, translatedTexts, targetLang, controller.signal);
    },
    [cleanupCurrentAudioElement, newsletter.id, playSectionAtIndex, sections]
  );

  const handlePauseOrResume = () => {
    if (playbackStatus === 'playing') {
      if (playbackModeRef.current === 'ai' && audioRef.current) {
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

    if (playbackStatus === 'paused') {
      if (playbackModeRef.current === 'ai' && audioRef.current) {
        audioRef.current.playbackRate = playbackRateRef.current;
        setPlaybackStatus('playing');
        const langShort =
          SUPPORTED_LANGUAGES.find((l) => l.code === activeLangRef.current)?.name ?? 'Audio';
        setStatusMessage(`Playing in ${langShort}`);
        void audioRef.current.play().catch(() => {
          setAudioError('Unable to resume audio playback.');
          stopPlayback();
        });
      } else {
        const runId = playbackRunIdRef.current;
        const signal = abortControllerRef.current?.signal ?? new AbortController().signal;
        void playSectionAtIndex(
          runId,
          currentIndexRef.current,
          activeTranslatedSectionsRef.current,
          activeLangRef.current,
          signal
        );
      }
    }
  };

  const handleLanguageChange = (nextLang: LanguageCode) => {
    setListenLanguage(nextLang);
    if (playbackStatus !== 'idle') {
      void startListening(nextLang, currentIndexRef.current);
    }
  };

  const handleSpeedChange = (nextRate: number) => {
    const normalized = normalizeSpeechRate(nextRate);
    setPlaybackRate(normalized);
  };

  const handleBack = () => {
    stopPlayback();
    onBack();
  };

  const activeBodyBlockIndex =
    activeSectionIndex !== null && sections[activeSectionIndex]?.kind === 'body'
      ? sections[activeSectionIndex].bodyBlockIndex
      : null;

  const isSubjectHighlighted =
    activeSectionIndex !== null && sections[activeSectionIndex]?.kind === 'subject';

  const progressPercent =
    activeSectionIndex !== null && sections.length > 0
      ? Math.round(((activeSectionIndex + 1) / sections.length) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Top-left Back Button */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="min-h-[44px] px-4 py-2 rounded-2xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-900 text-sm font-bold flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Newsletters</span>
        </button>
      </div>

      {/* Distraction-free Reading Article */}
      <article className="p-5 sm:p-8 rounded-3xl bg-white border border-slate-200 space-y-6">
        <header className="space-y-4 pb-5 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5 text-teal-800 font-bold">
              <Mail className="w-4 h-4 shrink-0" />
              <span>{newsletter.senderName}</span>
            </span>
            {newsletter.senderEmail && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500 break-all">{newsletter.senderEmail}</span>
              </>
            )}
          </div>

          <h2
            className={`text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight transition-colors ${
              isSubjectHighlighted
                ? 'bg-amber-50 ring-2 ring-amber-300 rounded-2xl px-3 py-2 -mx-3'
                : ''
            }`}
          >
            {newsletter.subject}
          </h2>

          <p className="text-xs sm:text-sm text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 shrink-0" />
              <span>
                Received {newsletter.dateLabel} at {newsletter.timeLabel}
              </span>
            </span>
            {newsletter.sourceAccountEmail && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-teal-800">
                  Received in: {newsletter.sourceAccountEmail}
                </span>
              </>
            )}
          </p>

          {/* Voice Listening Action & Language Selector */}
          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void startListening(listenLanguage, 0)}
              disabled={sections.length === 0}
              aria-label="Listen to Newsletter"
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm sm:text-base font-bold inline-flex items-center gap-2 transition-colors shadow-sm"
            >
              {playbackStatus === 'loading' ? (
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              ) : (
                <Volume2 className="w-5 h-5 shrink-0" />
              )}
              <span>Listen to Newsletter</span>
            </button>

            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-3 py-1.5 min-h-[44px]">
              <Globe className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <label
                htmlFor="newsletter-listen-language"
                className="text-xs sm:text-sm font-bold text-slate-700 whitespace-nowrap"
              >
                Listen in:
              </label>
              <select
                id="newsletter-listen-language"
                value={listenLanguage}
                onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                className="bg-transparent text-sm font-bold text-slate-900 focus:outline-none pr-1 min-h-[36px] cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {getLanguageDisplayLabel(lang.code)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Audio Controls Bar (shown once playback starts) */}
          {playbackStatus !== 'idle' && (
            <section
              aria-label="Newsletter audio playback controls"
              className="mt-2 p-4 sm:p-5 rounded-2xl bg-slate-50 border border-teal-200 space-y-4"
            >
              {/* Status + Section Progress */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  {playbackStatus === 'loading' ? (
                    <Loader2 className="w-4 h-4 text-teal-700 animate-spin shrink-0" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-teal-700 shrink-0" />
                  )}
                  <span>{statusMessage || 'Playing newsletter'}</span>
                </div>
                <span className="text-xs sm:text-sm font-bold text-teal-800 tabular-nums">
                  Section {(activeSectionIndex ?? 0) + 1} of {sections.length}
                </span>
              </div>

              {/* Progress Bar */}
              <div
                className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent}
              >
                <div
                  className="h-full bg-teal-600 transition-all duration-300 rounded-full"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {/* Controls Row: Play/Pause/Resume, Stop & Speed Slider */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handlePauseOrResume}
                    disabled={playbackStatus === 'loading'}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    {playbackStatus === 'playing' ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pause</span>
                      </>
                    ) : playbackStatus === 'paused' ? (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Resume</span>
                      </>
                    ) : (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Preparing...</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={stopPlayback}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-300 text-slate-800 hover:text-rose-800 text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <Square className="w-4 h-4" />
                    <span>Stop</span>
                  </button>
                </div>

                {/* Playback Speed Control (0.5x to 3.0x in 0.25x steps) */}
                <div className="flex flex-wrap items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-3 py-2">
                  <span className="text-xs font-bold text-slate-600">Speed</span>
                  <button
                    type="button"
                    onClick={() => handleSpeedChange(playbackRate - SPEECH_RATE_STEP)}
                    disabled={playbackRate <= MIN_SPEECH_RATE}
                    aria-label="Decrease playback speed"
                    className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-800"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="range"
                    min={MIN_SPEECH_RATE}
                    max={MAX_SPEECH_RATE}
                    step={SPEECH_RATE_STEP}
                    value={playbackRate}
                    onChange={(e) => handleSpeedChange(Number(e.target.value))}
                    aria-label="Newsletter playback speed"
                    className="w-28 sm:w-36 accent-teal-700 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => handleSpeedChange(playbackRate + SPEECH_RATE_STEP)}
                    disabled={playbackRate >= MAX_SPEECH_RATE}
                    aria-label="Increase playback speed"
                    className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-800"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="text-xs sm:text-sm font-extrabold text-teal-800 tabular-nums min-w-[68px] text-right">
                    {formatSpeechRate(playbackRate)}× Speed
                  </span>
                </div>
              </div>

              {audioError && (
                <p className="text-xs sm:text-sm font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  {audioError}
                </p>
              )}
            </section>
          )}
        </header>

        <div className="max-w-none">
          <SafeNewsletterContent
            htmlBody={newsletter.htmlBody}
            textBody={newsletter.textBody}
            fallbackSnippet={newsletter.snippet}
            activeBlockIndex={activeBodyBlockIndex}
          />
        </div>
      </article>
    </div>
  );
};
