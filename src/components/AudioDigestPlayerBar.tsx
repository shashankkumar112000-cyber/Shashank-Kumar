import React from 'react';
import {
  FileText,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { AudioDigestItem, NavEntry } from '../types/vaani';

export type AudioDigestStatus =
  | 'idle'
  | 'playing'
  | 'paused'
  | 'empty'
  | 'error';

interface AudioDigestPlayerBarProps {
  status: AudioDigestStatus;
  queue: AudioDigestItem[];
  currentIndex: number;
  readingFullContent: boolean;
  isPreparingAudio?: boolean;
  errorMessage: string | null;
  skippedPlayedCount: number;
  onPause: () => void;
  onResume: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onStop: () => void;
  onRetry?: () => void;
  onReadFullContent: () => void;
  onListenAllNow: () => void;
  onOpenSettings: () => void;
  onNavigateItem?: (target: NavEntry) => void;
}

export const AudioDigestPlayerBar: React.FC<AudioDigestPlayerBarProps> = ({
  status,
  queue,
  currentIndex,
  readingFullContent,
  isPreparingAudio = false,
  errorMessage,
  skippedPlayedCount,
  onPause,
  onResume,
  onPrevious,
  onNext,
  onStop,
  onRetry,
  onReadFullContent,
  onListenAllNow,
  onOpenSettings,
  onNavigateItem,
}) => {
  if (status === 'idle') return null;

  const currentItem = queue[currentIndex];
  const totalCount = queue.length;
  const remainingCount = Math.max(0, totalCount - (currentIndex + 1));
  const progressPercent =
    totalCount > 0 ? Math.min(100, Math.round(((currentIndex + 1) / totalCount) * 100)) : 0;

  if (status === 'empty') {
    return (
      <aside
        aria-label="Audio digest status"
        className="fixed bottom-16 md:bottom-5 left-3 right-3 md:left-auto md:right-6 md:w-[440px] z-40 rounded-2xl bg-white border border-slate-200 shadow-xl p-3.5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <Volume2 className="w-4 h-4 text-teal-700" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">
                {skippedPlayedCount > 0
                  ? 'All selected items have already been played'
                  : 'No messages found in your selected features'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {skippedPlayedCount > 0
                  ? `${skippedPlayedCount} previously played ${skippedPlayedCount === 1 ? 'item was' : 'items were'} skipped.`
                  : 'Try selecting more features in My Daily Listening.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStop}
            aria-label="Close audio bar"
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {skippedPlayedCount > 0 && (
            <button
              type="button"
              onClick={onListenAllNow}
              className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Listen to All</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold whitespace-nowrap transition-colors"
          >
            Choose Features
          </button>
        </div>
      </aside>
    );
  }

  if (status === 'error') {
    return (
      <aside
        aria-label="Audio digest error"
        className="fixed bottom-16 md:bottom-5 left-3 right-3 md:left-auto md:right-6 md:w-[440px] z-40 rounded-2xl bg-white border border-rose-200 shadow-xl p-3.5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-rose-800">Audio Playback Unavailable</p>
            <p className="text-xs text-slate-700 mt-0.5">
              {errorMessage ?? 'Speech synthesis could not run in this browser.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onStop}
            aria-label="Close audio player"
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {onRetry && (
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Try Again</span>
            </button>
          </div>
        )}
      </aside>
    );
  }

  if (!currentItem) return null;

  return (
    <aside
      aria-label="Personalised audio player"
      className="fixed bottom-16 md:bottom-5 left-3 right-3 md:left-auto md:right-6 md:w-[450px] z-40 rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden"
    >
      {/* Progress bar */}
      <div className="h-1 w-full bg-slate-100">
        <div
          className="h-full bg-teal-700 transition-all duration-200"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="p-3 sm:p-3.5 space-y-2.5">
        {/* Title & Progress Row */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0 mt-0.5">
              <Volume2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-teal-800 uppercase tracking-wide">
                {status === 'paused'
                  ? 'Paused'
                  : isPreparingAudio
                    ? 'Preparing Voice…'
                    : 'Now Playing'}
                {readingFullContent ? ' · Full Text' : ''}
              </p>
              {currentItem.navigateTarget && onNavigateItem ? (
                <button
                  type="button"
                  onClick={() => onNavigateItem(currentItem.navigateTarget!)}
                  className="text-sm font-extrabold text-slate-900 hover:text-teal-800 truncate block max-w-full text-left"
                  title={currentItem.title}
                >
                  {currentItem.title}
                </button>
              ) : (
                <p
                  className="text-sm font-extrabold text-slate-900 truncate"
                  title={currentItem.title}
                >
                  {currentItem.title}
                </p>
              )}
              <p className="text-xs text-slate-600 tabular-nums truncate">
                {currentItem.sourceLabel} · Message {currentIndex + 1} of {totalCount}
                {remainingCount > 0 ? ` · ${remainingCount} remaining` : ' · Last message'}
              </p>
            </div>
          </div>

          {currentItem.hasFullContent && !readingFullContent && (
            <button
              type="button"
              onClick={onReadFullContent}
              className="min-h-[44px] px-3 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Read Full</span>
            </button>
          )}
        </div>

        {/* Playback Controls */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevious}
              disabled={currentIndex === 0}
              aria-label="Previous message"
              className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <SkipBack className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            {status === 'playing' ? (
              <button
                type="button"
                onClick={onPause}
                aria-label="Pause playback"
                className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onResume}
                aria-label="Resume playback"
                className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume</span>
              </button>
            )}

            <button
              type="button"
              onClick={onNext}
              aria-label="Next message"
              className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <span>Next</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onStop}
            aria-label="Stop playback"
            className="min-h-[44px] px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>Stop</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
