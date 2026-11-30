import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Loader2,
  Minus,
  Newspaper,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  GmailConnectionMode,
  LanguageCode,
  NewsletterItem,
  NewsletterSummaryResult,
} from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';
import {
  formatDateKeyLabel,
  getLocalDateKey,
  getOffsetDateKey,
  sortReverseChronological,
} from '../services/newsletterClient';
import {
  NewsletterTtsError,
  estimateNewsletterReadingMinutes,
  fetchNewsletterSectionAudioBlobUrl,
  formatNewsletterReadingTime,
  getLanguageDisplayLabel,
  isNewsletterTtsInCooldown,
  speakSectionViaBrowserFallback,
  stopBrowserSpeechFallback,
} from '../services/newsletterAudioService';
import {
  buildSummaryAnnouncementText,
  buildSummarySpeechSegments,
  formatSummaryListenTime,
  getCachedNewsletterSummary,
  getOrGenerateNewsletterSummary,
} from '../services/newsletterSummaryService';
import {
  DEFAULT_SPEECH_RATE,
  MAX_SPEECH_RATE,
  MIN_SPEECH_RATE,
  SPEECH_RATE_STEP,
  formatSpeechRate,
  normalizeSpeechRate,
  unlockAudioPlayback,
} from '../services/voiceService';

export type NewsletterDatePreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | '2_days'
  | '3_days'
  | '4_days'
  | '5_days'
  | 'custom';

interface NewsletterScreenProps {
  gmailMode: GmailConnectionMode;
  connectedGmailEmails: string[];
  newsletters: NewsletterItem[];
  readNewsletterIds: string[];
  newslettersLoading: boolean;
  newslettersError: string | null;
  activeDateFilter: NewsletterDatePreset;
  customDateKey: string;
  customDateSearchResults: NewsletterItem[] | null;
  customDateSearchLoading: boolean;
  listenLanguage: LanguageCode;
  speechRate?: number;
  userScope?: string;
  onSelectPresetFilter: (preset: Exclude<NewsletterDatePreset, 'custom'>) => void;
  onSearchCalendarDate: (dateKey: string) => void;
  onClearDateFilter: () => void;
  onRefreshLiveNewsletters: () => void;
  onOpenNewsletter: (newsletterId: string) => void;
}

const DATE_PRESETS: Array<{
  id: Exclude<NewsletterDatePreset, 'custom'>;
  label: string;
  daysAgo: number | null;
}> = [
  { id: 'all', label: 'All', daysAgo: null },
  { id: 'today', label: 'Today', daysAgo: 0 },
  { id: 'yesterday', label: 'Yesterday', daysAgo: 1 },
  { id: '2_days', label: '2 Days Ago', daysAgo: 2 },
  { id: '3_days', label: '3 Days Ago', daysAgo: 3 },
  { id: '4_days', label: '4 Days Ago', daysAgo: 4 },
  { id: '5_days', label: '5 Days Ago', daysAgo: 5 },
];

const CardImageBelowHeading: React.FC<{ src?: string; alt: string }> = React.memo(({
  src,
  alt,
}) => {
  const [hidden, setHidden] = useState(false);

  if (!src || hidden) {
    return null;
  }

  return (
    <div className="w-full max-h-52 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setHidden(true)}
        className="w-full h-44 sm:h-48 object-cover"
      />
    </div>
  );
});

type SummaryPlaylistStatus =
  | 'idle'
  | 'generating'
  | 'loading_audio'
  | 'playing'
  | 'paused'
  | 'error';

export const NewsletterScreen: React.FC<NewsletterScreenProps> = React.memo(({
  gmailMode,
  connectedGmailEmails,
  newsletters,
  readNewsletterIds,
  newslettersLoading,
  newslettersError,
  activeDateFilter,
  customDateKey,
  customDateSearchResults,
  customDateSearchLoading,
  listenLanguage,
  speechRate = DEFAULT_SPEECH_RATE,
  userScope = 'guest',
  onSelectPresetFilter,
  onSearchCalendarDate,
  onClearDateFilter,
  onRefreshLiveNewsletters,
  onOpenNewsletter,
}) => {
  const todayKey = getLocalDateKey();
  const [calendarInput, setCalendarInput] = useState(customDateKey || todayKey);
  const readIdSet = useMemo(() => new Set(readNewsletterIds), [readNewsletterIds]);

  // Sequential AI Summary Playlist state
  const [playlistQueue, setPlaylistQueue] = useState<NewsletterItem[]>([]);
  const [playlistIndex, setPlaylistIndex] = useState<number>(0);
  const [playlistStatus, setPlaylistStatus] = useState<SummaryPlaylistStatus>('idle');
  const [playlistError, setPlaylistError] = useState<string | null>(null);
  const [playlistAudioError, setPlaylistAudioError] = useState<string | null>(null);
  const [currentSummary, setCurrentSummary] = useState<NewsletterSummaryResult | null>(null);
  const [playlistRate, setPlaylistRate] = useState<number>(() =>
    normalizeSpeechRate(speechRate)
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const runIdRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const prefetchControllerRef = useRef<AbortController | null>(null);
  const playbackModeRef = useRef<'ai' | 'browser' | null>(null);
  const playlistRateRef = useRef<number>(playlistRate);
  const currentSegmentsRef = useRef<string[]>([]);
  const currentSegmentIndexRef = useRef<number>(0);
  const currentPlaylistQueueRef = useRef<NewsletterItem[]>([]);
  const currentPlaylistIndexRef = useRef<number>(0);
  const audioUrlCacheRef = useRef<Map<string, string>>(new Map());
  const pendingAudioRequestsRef = useRef<Map<string, Promise<string>>>(new Map());

  useEffect(() => {
    playlistRateRef.current = playlistRate;
    if (audioRef.current) {
      audioRef.current.playbackRate = playlistRate;
      audioRef.current.defaultPlaybackRate = playlistRate;
    }
  }, [playlistRate]);

  useEffect(() => {
    setPlaylistRate(normalizeSpeechRate(speechRate));
  }, [speechRate]);

  const displayedNewsletters = useMemo(() => {
    if (activeDateFilter === 'custom') {
      const source =
        customDateSearchResults ??
        newsletters.filter((n) => n.dateKey === customDateKey);
      return sortReverseChronological(source);
    }

    const presetMeta = DATE_PRESETS.find((p) => p.id === activeDateFilter);
    if (!presetMeta || presetMeta.daysAgo === null) {
      return sortReverseChronological(newsletters);
    }

    const targetDateKey = getOffsetDateKey(presetMeta.daysAgo);
    return sortReverseChronological(
      newsletters.filter((n) => n.dateKey === targetDateKey)
    );
  }, [activeDateFilter, customDateKey, customDateSearchResults, newsletters]);

  const readingTimeById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of displayedNewsletters) {
      map.set(
        item.id,
        formatNewsletterReadingTime(estimateNewsletterReadingMinutes(item))
      );
    }
    return map;
  }, [displayedNewsletters]);

  const activeHeadingLabel = useMemo(() => {
    if (activeDateFilter === 'custom' && customDateKey) {
      return `Newsletters · ${formatDateKeyLabel(customDateKey)}`;
    }
    const presetMeta = DATE_PRESETS.find((p) => p.id === activeDateFilter);
    if (!presetMeta || presetMeta.daysAgo === null) {
      return 'All Subscribed Newsletters';
    }
    return `${presetMeta.label} · ${formatDateKeyLabel(
      getOffsetDateKey(presetMeta.daysAgo)
    )}`;
  }, [activeDateFilter, customDateKey]);

  const isLoading =
    activeDateFilter === 'custom' ? customDateSearchLoading : newslettersLoading;

  const cleanupAudioElement = useCallback(() => {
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

  const stopSummaryPlaylist = useCallback(() => {
    runIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (prefetchControllerRef.current) {
      prefetchControllerRef.current.abort();
      prefetchControllerRef.current = null;
    }
    cleanupAudioElement();
    setPlaylistStatus('idle');
    setPlaylistQueue([]);
    setPlaylistIndex(0);
    setPlaylistError(null);
    setPlaylistAudioError(null);
    setCurrentSummary(null);
    currentPlaylistQueueRef.current = [];
    currentPlaylistIndexRef.current = 0;
    currentSegmentsRef.current = [];
    currentSegmentIndexRef.current = 0;
  }, [cleanupAudioElement]);

  useEffect(() => {
    return () => {
      stopSummaryPlaylist();
      for (const url of audioUrlCacheRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      audioUrlCacheRef.current.clear();
      pendingAudioRequestsRef.current.clear();
    };
  }, [stopSummaryPlaylist]);

  const getOrFetchSegmentAudioUrl = useCallback(
    async (
      newsletterId: string,
      segmentIdx: number,
      text: string,
      lang: LanguageCode,
      cacheSalt: string,
      signal: AbortSignal
    ): Promise<string> => {
      const cacheKey = `${newsletterId}::${cacheSalt}::${lang}::${segmentIdx}`;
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

  const prefetchNextNewsletterSummary = useCallback(
    (nextNewsletter: NewsletterItem | undefined, lang: LanguageCode) => {
      if (!nextNewsletter) return;
      if (getCachedNewsletterSummary(nextNewsletter, lang, userScope)) return;

      if (prefetchControllerRef.current) {
        prefetchControllerRef.current.abort();
      }
      const controller = new AbortController();
      prefetchControllerRef.current = controller;

      void getOrGenerateNewsletterSummary({
        newsletter: nextNewsletter,
        language: lang,
        userScope,
        signal: controller.signal,
      }).catch(() => {
        // Ignore background prefetch failure; handled directly if user reaches that item
      });
    },
    [userScope]
  );

  const playSummarySegment = useCallback(
    async (
      runId: number,
      nlIndex: number,
      segIndex: number,
      segments: string[],
      queue: NewsletterItem[],
      lang: LanguageCode,
      cacheSalt: string,
      signal: AbortSignal,
      playNewsletterAt: (
        targetRunId: number,
        targetNlIndex: number,
        targetQueue: NewsletterItem[],
        targetLang: LanguageCode,
        targetSignal: AbortSignal
      ) => Promise<void>
    ) => {
      if (runIdRef.current !== runId || signal.aborted) return;

      if (segIndex >= segments.length) {
        if (nlIndex + 1 < queue.length) {
          await playNewsletterAt(runId, nlIndex + 1, queue, lang, signal);
        } else {
          stopSummaryPlaylist();
        }
        return;
      }

      currentSegmentIndexRef.current = segIndex;
      const text = segments[segIndex] ?? '';
      if (!text.trim()) {
        await playSummarySegment(
          runId,
          nlIndex,
          segIndex + 1,
          segments,
          queue,
          lang,
          cacheSalt,
          signal,
          playNewsletterAt
        );
        return;
      }

      const nlItem = queue[nlIndex];
      const cacheKey = `${nlItem.id}::${cacheSalt}::${lang}::${segIndex}`;
      const hasCachedAudio = audioUrlCacheRef.current.has(cacheKey);
      if (!hasCachedAudio && !isNewsletterTtsInCooldown()) {
        setPlaylistStatus('loading_audio');
      }

      try {
        const audioUrl = await getOrFetchSegmentAudioUrl(
          nlItem.id,
          segIndex,
          text,
          lang,
          cacheSalt,
          signal
        );
        if (runIdRef.current !== runId || signal.aborted) return;

        cleanupAudioElement();
        const audio = new Audio(audioUrl);
        audio.defaultPlaybackRate = playlistRateRef.current;
        audio.playbackRate = playlistRateRef.current;
        audioRef.current = audio;
        playbackModeRef.current = 'ai';

        audio.onended = () => {
          if (runIdRef.current !== runId) return;
          void playSummarySegment(
            runId,
            nlIndex,
            segIndex + 1,
            segments,
            queue,
            lang,
            cacheSalt,
            signal,
            playNewsletterAt
          );
        };

        audio.onerror = () => {
          if (runIdRef.current !== runId) return;
          cleanupAudioElement();
          setPlaylistAudioError('Audio playback hit an error on this summary.');
          setPlaylistStatus('error');
        };

        setPlaylistStatus('playing');
        await audio.play();
      } catch (err) {
        if (runIdRef.current !== runId || signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;

        const isQuotaErr = err instanceof NewsletterTtsError && err.isQuotaExceeded;
        cleanupAudioElement();
        playbackModeRef.current = 'browser';
        setPlaylistStatus('playing');

        const started = speakSectionViaBrowserFallback({
          text,
          language: lang,
          speechRate: playlistRateRef.current,
          onEnd: () => {
            if (runIdRef.current !== runId) return;
            void playSummarySegment(
              runId,
              nlIndex,
              segIndex + 1,
              segments,
              queue,
              lang,
              cacheSalt,
              signal,
              playNewsletterAt
            );
          },
          onError: () => {
            if (runIdRef.current !== runId) return;
            cleanupAudioElement();
            setPlaylistAudioError(
              isQuotaErr
                ? 'Free-tier Gemini AI voice limit reached and no device speech voices are available. Text summary remains visible below.'
                : 'Voice playback is unavailable in this browser. Text summary remains visible below.'
            );
            setPlaylistStatus('error');
          },
        });

        if (!started) {
          cleanupAudioElement();
          setPlaylistAudioError(
            isQuotaErr
              ? 'Free-tier Gemini AI voice limit reached and device voice is unsupported here. Text summary remains visible below.'
              : 'Voice playback could not start on this device. Text summary remains visible below.'
          );
          setPlaylistStatus('error');
        }
      }
    },
    [cleanupAudioElement, getOrFetchSegmentAudioUrl, stopSummaryPlaylist]
  );

  const playNewsletterSummaryAtIndex = useCallback(
    async (
      runId: number,
      nlIndex: number,
      queue: NewsletterItem[],
      lang: LanguageCode,
      signal: AbortSignal
    ) => {
      if (runIdRef.current !== runId || signal.aborted) return;
      if (nlIndex < 0 || nlIndex >= queue.length) {
        stopSummaryPlaylist();
        return;
      }

      cleanupAudioElement();
      currentPlaylistIndexRef.current = nlIndex;
      setPlaylistIndex(nlIndex);
      setPlaylistError(null);
      setPlaylistAudioError(null);
      currentSegmentsRef.current = [];
      currentSegmentIndexRef.current = 0;

      const targetNewsletter = queue[nlIndex];
      const cached = getCachedNewsletterSummary(targetNewsletter, lang, userScope);
      if (cached) {
        setCurrentSummary(cached);
      } else {
        setCurrentSummary(null);
        setPlaylistStatus('generating');
      }

      try {
        const { summary } = await getOrGenerateNewsletterSummary({
          newsletter: targetNewsletter,
          language: lang,
          userScope,
          signal,
        });
        if (runIdRef.current !== runId || signal.aborted) return;

        setCurrentSummary(summary);
        prefetchNextNewsletterSummary(queue[nlIndex + 1], lang);

        const announcement = buildSummaryAnnouncementText(
          targetNewsletter,
          nlIndex,
          queue.length,
          lang
        );
        const bodySegments = buildSummarySpeechSegments(summary).map((s) => s.text);
        const allSegments = [announcement, ...bodySegments].filter((s) => s.trim().length > 0);
        currentSegmentsRef.current = allSegments;

        await playSummarySegment(
          runId,
          nlIndex,
          0,
          allSegments,
          queue,
          lang,
          summary.generatedAtIso,
          signal,
          playNewsletterSummaryAtIndex
        );
      } catch (err) {
        if (runIdRef.current !== runId || signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setPlaylistError(
          err instanceof Error
            ? err.message
            : 'Failed to generate summary for this newsletter.'
        );
        setPlaylistStatus('error');
      }
    },
    [
      cleanupAudioElement,
      playSummarySegment,
      prefetchNextNewsletterSummary,
      stopSummaryPlaylist,
      userScope,
    ]
  );

  const startSummariesPlaylist = useCallback(
    (startIndex = 0) => {
      if (displayedNewsletters.length === 0) return;
      unlockAudioPlayback();

      const nextRunId = runIdRef.current + 1;
      runIdRef.current = nextRunId;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const queueSnapshot = [...displayedNewsletters];
      currentPlaylistQueueRef.current = queueSnapshot;
      setPlaylistQueue(queueSnapshot);

      const safeIdx = Math.max(0, Math.min(startIndex, queueSnapshot.length - 1));
      void playNewsletterSummaryAtIndex(
        nextRunId,
        safeIdx,
        queueSnapshot,
        listenLanguage,
        controller.signal
      );
    },
    [displayedNewsletters, listenLanguage, playNewsletterSummaryAtIndex]
  );

  const jumpToPlaylistIndex = useCallback(
    (targetIdx: number) => {
      const queue = currentPlaylistQueueRef.current;
      if (targetIdx < 0 || targetIdx >= queue.length) return;
      unlockAudioPlayback();

      const nextRunId = runIdRef.current + 1;
      runIdRef.current = nextRunId;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      void playNewsletterSummaryAtIndex(
        nextRunId,
        targetIdx,
        queue,
        listenLanguage,
        controller.signal
      );
    },
    [listenLanguage, playNewsletterSummaryAtIndex]
  );

  const handlePlaylistPauseOrResume = useCallback(() => {
    if (playlistStatus === 'playing') {
      if (playbackModeRef.current === 'ai' && audioRef.current) {
        audioRef.current.pause();
      } else {
        stopBrowserSpeechFallback();
      }
      setPlaylistStatus('paused');
      return;
    }

    if (playlistStatus === 'paused') {
      unlockAudioPlayback();
      if (playbackModeRef.current === 'ai' && audioRef.current) {
        audioRef.current.playbackRate = playlistRateRef.current;
        setPlaylistStatus('playing');
        void audioRef.current.play().catch(() => {
          setPlaylistAudioError('Unable to resume summary playback.');
          setPlaylistStatus('error');
        });
      } else {
        const signal = abortControllerRef.current?.signal ?? new AbortController().signal;
        void playSummarySegment(
          runIdRef.current,
          currentPlaylistIndexRef.current,
          currentSegmentIndexRef.current,
          currentSegmentsRef.current,
          currentPlaylistQueueRef.current,
          listenLanguage,
          currentSummary?.generatedAtIso ?? 'summary',
          signal,
          playNewsletterSummaryAtIndex
        );
      }
    }
  }, [
    currentSummary?.generatedAtIso,
    listenLanguage,
    playNewsletterSummaryAtIndex,
    playSummarySegment,
    playlistStatus,
  ]);

  const currentPlaylistItem = playlistQueue[playlistIndex];
  const playlistProgressPercent =
    playlistQueue.length > 0
      ? Math.round(((playlistIndex + 1) / playlistQueue.length) * 100)
      : 0;
  const activeLanguageShort =
    SUPPORTED_LANGUAGES.find((l) => l.code === listenLanguage)?.name ?? 'Selected language';

  return (
    <div className="space-y-5">
      {/* Top Section: Heading, Subtitle, Listen to Summaries, Date Filters & Calendar Search */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <Newspaper className="w-6 h-6 text-amber-800" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Newsletter Padhein
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                All your subscribed newsletters, organised in one place.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {gmailMode === 'oauth_live' && connectedGmailEmails.length > 0
                  ? `Connected Gmail (${connectedGmailEmails.join(', ')}) + sample newsletters`
                  : 'Preloaded sample newsletters · Gmail can be linked anytime in Connected Accounts'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => startSummariesPlaylist(0)}
              disabled={isLoading || displayedNewsletters.length === 0}
              aria-label="Listen to Summaries"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Listen to Summaries</span>
            </button>

            {gmailMode === 'oauth_live' && (
              <button
                type="button"
                onClick={onRefreshLiveNewsletters}
                disabled={newslettersLoading}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 border border-slate-200 text-slate-900 text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <RefreshCw
                  className={`w-4 h-4 ${newslettersLoading ? 'animate-spin' : ''}`}
                />
                <span>{newslettersLoading ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Playlist Controls Panel (shown only after clicking Listen to Summaries) */}
        {playlistStatus !== 'idle' && currentPlaylistItem && (
          <div
            aria-label="Newsletter summaries playback controls"
            className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-teal-200 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-teal-900">
                {playlistStatus === 'generating' || playlistStatus === 'loading_audio' ? (
                  <Loader2 className="w-4 h-4 text-teal-700 animate-spin shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 text-teal-700 shrink-0" />
                )}
                <span>
                  {playlistStatus === 'generating'
                    ? `Generating ${activeLanguageShort} summary...`
                    : playlistStatus === 'loading_audio'
                      ? `Preparing ${activeLanguageShort} voice...`
                      : playlistStatus === 'paused'
                        ? `Paused · ${activeLanguageShort}`
                        : playlistStatus === 'error'
                          ? 'Playback Attention Needed'
                          : `Playing Summaries · ${getLanguageDisplayLabel(listenLanguage)}`}
                </span>
              </div>

              <span className="text-xs sm:text-sm font-bold text-teal-800 tabular-nums">
                Summary {playlistIndex + 1} of {playlistQueue.length}
              </span>
            </div>

            {/* Progress Bar */}
            <div
              className="w-full h-2 rounded-full bg-slate-200 overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={playlistProgressPercent}
            >
              <div
                className="h-full bg-teal-600 transition-all duration-300 rounded-full"
                style={{ width: `${playlistProgressPercent}%` }}
              />
            </div>

            {/* Current Newsletter Details */}
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                {currentPlaylistItem.subject}
              </p>
              <p className="text-xs font-semibold text-teal-800">
                {currentPlaylistItem.senderName}
                {currentSummary
                  ? ` · ${formatSummaryListenTime(currentSummary.estimatedListenSeconds)}`
                  : ''}
              </p>
            </div>

            {/* Playback Controls + Speed */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => jumpToPlaylistIndex(playlistIndex - 1)}
                  disabled={playlistIndex === 0}
                  aria-label="Previous Summary"
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-300 text-slate-900 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <SkipBack className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  onClick={handlePlaylistPauseOrResume}
                  disabled={
                    playlistStatus === 'generating' ||
                    playlistStatus === 'loading_audio' ||
                    playlistStatus === 'error'
                  }
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  {playlistStatus === 'playing' ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Pause</span>
                    </>
                  ) : playlistStatus === 'paused' ? (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Preparing</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => jumpToPlaylistIndex(playlistIndex + 1)}
                  disabled={playlistIndex + 1 >= playlistQueue.length}
                  aria-label="Next Summary"
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-300 text-slate-900 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Next</span>
                  <SkipForward className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={stopSummaryPlaylist}
                  aria-label="Stop Summaries"
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-300 text-slate-800 hover:text-rose-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Square className="w-4 h-4" />
                  <span>Stop</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5">
                <span className="text-xs font-bold text-slate-600">Speed</span>
                <button
                  type="button"
                  onClick={() => setPlaylistRate((r) => normalizeSpeechRate(r - SPEECH_RATE_STEP))}
                  disabled={playlistRate <= MIN_SPEECH_RATE}
                  aria-label="Decrease summary speed"
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-800"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={MIN_SPEECH_RATE}
                  max={MAX_SPEECH_RATE}
                  step={SPEECH_RATE_STEP}
                  value={playlistRate}
                  onChange={(e) => setPlaylistRate(normalizeSpeechRate(Number(e.target.value)))}
                  aria-label="Summary playlist playback speed"
                  className="w-24 sm:w-32 accent-teal-700 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setPlaylistRate((r) => normalizeSpeechRate(r + SPEECH_RATE_STEP))}
                  disabled={playlistRate >= MAX_SPEECH_RATE}
                  aria-label="Increase summary speed"
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-extrabold text-teal-800 tabular-nums min-w-[54px] text-right">
                  {formatSpeechRate(playlistRate)}×
                </span>
              </div>
            </div>

            {playlistError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-semibold text-rose-900">{playlistError}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => jumpToPlaylistIndex(playlistIndex)}
                    className="min-h-[36px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                  {playlistIndex + 1 < playlistQueue.length && (
                    <button
                      type="button"
                      onClick={() => jumpToPlaylistIndex(playlistIndex + 1)}
                      className="min-h-[36px] px-3 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-bold"
                    >
                      Skip to Next
                    </button>
                  )}
                </div>
              </div>
            )}

            {playlistAudioError && (
              <p className="text-xs sm:text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {playlistAudioError}
              </p>
            )}

            {currentSummary && (
              <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2 max-h-56 overflow-y-auto">
                <p className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                  {currentSummary.headline}
                </p>
                {currentSummary.sections.map((sec, idx) => (
                  <div key={idx} className="space-y-0.5">
                    {sec.heading && (
                      <p className="text-[11px] font-extrabold text-teal-800 uppercase tracking-wide">
                        {sec.heading}
                      </p>
                    )}
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {sec.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Selectable Date Filters */}
        <div className="space-y-2 pt-1">
          <p className="text-xs font-semibold text-slate-600">Filter by Date</p>
          <div className="flex flex-wrap items-center gap-2">
            {DATE_PRESETS.map((preset) => {
              const active = activeDateFilter === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPresetFilter(preset.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Calendar / Date Picker Search */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (calendarInput) {
              onSearchCalendarDate(calendarInput);
            }
          }}
          className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5"
        >
          <label
            htmlFor="newsletter-calendar-picker"
            className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mr-1"
          >
            <Calendar className="w-4 h-4 text-teal-700" />
            <span>Select Date:</span>
          </label>
          <input
            id="newsletter-calendar-picker"
            type="date"
            value={calendarInput}
            max={todayKey}
            onChange={(e) => {
              const nextDate = e.target.value;
              setCalendarInput(nextDate);
              if (nextDate) {
                onSearchCalendarDate(nextDate);
              }
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
          />
          <button
            type="submit"
            disabled={!calendarInput || customDateSearchLoading}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>{customDateSearchLoading ? 'Searching...' : 'Search Date'}</span>
          </button>
          {activeDateFilter !== 'all' && (
            <button
              type="button"
              onClick={onClearDateFilter}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <X className="w-4 h-4" />
              <span>Show All</span>
            </button>
          )}
        </form>
      </section>

      {newslettersError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-900">
          {newslettersError}
        </div>
      )}

      {/* Vertically Organised Rectangular Newsletter Cards */}
      <section aria-label="Newsletter List" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
            {activeHeadingLabel}
          </h3>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {displayedNewsletters.length}{' '}
            {displayedNewsletters.length === 1 ? 'newsletter' : 'newsletters'}
          </span>
        </div>

        {isLoading ? (
          <div className="p-6 rounded-3xl bg-white border border-slate-200 text-sm text-slate-600 text-center">
            Loading newsletters...
          </div>
        ) : displayedNewsletters.length === 0 ? (
          <div className="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
            <p className="text-base font-bold text-slate-900">
              No newsletters received on this date.
            </p>
            <p className="text-sm text-slate-600">
              Select another date filter above or tap Show All to browse recent issues.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {displayedNewsletters.map((item) => {
              const isRead = readIdSet.has(item.id);
              const readingTimeLabel =
                readingTimeById.get(item.id) ??
                formatNewsletterReadingTime(estimateNewsletterReadingMinutes(item));

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenNewsletter(item.id)}
                  className="w-full p-5 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex flex-col gap-3 transition-colors"
                >
                  {/* 1. Headline at top + 2. Publication/Sender + Date received + Reading Time */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-start gap-2">
                        <h4 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                          {item.subject}
                        </h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-slate-600">
                        <span className="text-teal-800 font-bold">
                          {item.senderName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {item.dateLabel} · {item.timeLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          <span>{readingTimeLabel}</span>
                        </span>
                        {item.category && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-500">{item.category}</span>
                          </>
                        )}
                        {item.sourceAccountEmail && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-teal-800">
                              Received in: {item.sourceAccountEmail}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 mt-1">
                      {isRead && (
                        <span
                          title="Read"
                          aria-label="Read"
                          className="w-5 h-5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                      )}
                      <ChevronRight className="w-5 h-5 text-slate-400" />
                    </div>
                  </div>

                  {/* 3. Image below heading (only when available, zero empty placeholder) */}
                  <CardImageBelowHeading
                    src={item.thumbnailUrl}
                    alt={`${item.senderName} — ${item.subject}`}
                  />

                  {/* 4. Short preview */}
                  {item.snippet && (
                    <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                      {item.snippet}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
});
