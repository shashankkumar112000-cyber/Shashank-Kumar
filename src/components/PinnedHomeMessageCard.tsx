import React from 'react';
import {
  Building2,
  FileText,
  HeartPulse,
  Landmark,
  Mail,
  X,
} from 'lucide-react';
import type { LanguageCode, MessageCategory, VaaniMessage } from '../types/vaani';

interface PinnedHomeMessageCardProps {
  message: VaaniMessage;
  language: LanguageCode;
  onOpenMessage: (messageId: string) => void;
  onDismiss: () => void;
}

interface ParsedRailwayDetails {
  subtitle: string;
  train?: string;
  from?: string;
  to?: string;
  date?: string;
  departure?: string;
  coachSeat?: string;
  pnr?: string;
}

function isRailwayMessage(message: VaaniMessage): boolean {
  const combined = `${message.sender} ${message.title} ${message.originalText}`.toLowerCase();
  return (
    combined.includes('irctc') ||
    (combined.includes('train') && combined.includes('pnr'))
  );
}

function parseRailwayDetails(message: VaaniMessage): ParsedRailwayDetails {
  const text = message.originalText;

  const trainMatch = text.match(/Train:\s*([^.]+?)(?:\.|$)/i);
  const fromToMatch = text.match(/From:\s*(.+?)\s+To:\s*([^.]+?)(?:\.|$)/i);
  const dateDepMatch = text.match(
    /Date:\s*([^,.\n]+?)(?:,\s*Departure:\s*([^.]+?))?(?:\.|$)/i
  );
  const departureFallbackMatch = text.match(/Departure:\s*([^.]+?)(?:\.|$)/i);
  const coachMatch = text.match(/Coach:\s*([^.]+?)(?:\.|$)/i);
  const pnrMatch = text.match(/PNR:\s*([A-Z0-9-]+)/i);

  const subtitleMatch = text.match(
    /Your train journey is scheduled[^.]*\./i
  );

  return {
    subtitle: subtitleMatch
      ? subtitleMatch[0].trim()
      : message.simpleExplanation.en.split('.')[0] + '.',
    train: trainMatch?.[1]?.trim(),
    from: fromToMatch?.[1]?.trim(),
    to: fromToMatch?.[2]?.trim(),
    date: dateDepMatch?.[1]?.trim(),
    departure: (dateDepMatch?.[2] ?? departureFallbackMatch?.[1])?.trim(),
    coachSeat: coachMatch?.[1]?.trim(),
    pnr: pnrMatch?.[1]?.trim(),
  };
}

function getCategoryIcon(category: MessageCategory) {
  switch (category) {
    case 'Banking':
      return <Landmark className="w-6 h-6 text-teal-800" />;
    case 'Bills':
      return <FileText className="w-6 h-6 text-amber-800" />;
    case 'Healthcare':
      return <HeartPulse className="w-6 h-6 text-rose-700" />;
    case 'Government':
      return <Building2 className="w-6 h-6 text-sky-800" />;
    default:
      return <Mail className="w-6 h-6 text-slate-700" />;
  }
}

const RailwayCrestLogo: React.FC = () => (
  <div className="flex flex-col items-center justify-center shrink-0 w-14 sm:w-16 gap-1">
    <div
      className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-sky-950 text-white border border-sky-900 flex items-center justify-center shadow-xs"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 40 40"
        fill="none"
        className="w-8 h-8 sm:w-9 sm:h-9"
      >
        <circle cx="20" cy="20" r="17" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="3 2" />
        <rect x="12" y="10" width="16" height="16" rx="4" fill="#F8FAFC" />
        <rect x="14.5" y="13" width="11" height="6" rx="1.5" fill="#0C4A6E" />
        <circle cx="15.5" cy="22.5" r="1.4" fill="#F59E0B" />
        <circle cx="24.5" cy="22.5" r="1.4" fill="#F59E0B" />
        <path
          d="M15 26.5L12 31M25 26.5L28 31M13.5 29H26.5"
          stroke="#F8FAFC"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
    <span className="text-[11px] font-extrabold tracking-wide text-sky-950 leading-none">
      IRCTC
    </span>
  </div>
);

export const PinnedHomeMessageCard: React.FC<PinnedHomeMessageCardProps> = ({
  message,
  language,
  onOpenMessage,
  onDismiss,
}) => {
  const railway = isRailwayMessage(message);
  const railInfo = railway ? parseRailwayDetails(message) : null;

  const summaryText =
    language === 'hi'
      ? message.simpleExplanation.hi
      : language === 'en'
        ? message.simpleExplanation.en
        : message.simpleExplanation.hinglish;

  return (
    <section
      aria-label="Important pinned message"
      className="relative rounded-2xl bg-white border border-slate-200 shadow-xs hover:border-slate-300 transition-colors"
    >
      {/* Top-right Dismiss (×) icon */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        aria-label="Dismiss message from homepage"
        title="Dismiss from homepage"
        className="absolute top-2 right-2 z-10 min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
      >
        <X className="w-4 h-4" />
      </button>

      {/* Main horizontal rectangular clickable area linking to original message */}
      <button
        type="button"
        onClick={() => onOpenMessage(message.id)}
        className="w-full p-4 sm:px-5 sm:py-4 pr-14 text-left flex items-start gap-3.5 sm:gap-4 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
      >
        {/* Left side: Railway Logo or Message Category Icon */}
        {railway ? (
          <RailwayCrestLogo />
        ) : (
          <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
            {getCategoryIcon(message.category)}
          </div>
        )}

        {/* Middle section: Important Message Information */}
        {railway && railInfo ? (
          <div className="min-w-0 flex-1 space-y-1.5">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 leading-snug">
                {message.title}
              </h2>
              <p className="text-sm font-medium text-slate-700">
                {railInfo.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1 pt-0.5 text-xs sm:text-sm text-slate-700 tabular-nums">
              {railInfo.train && (
                <p className="sm:col-span-2 lg:col-span-3 truncate">
                  <span className="font-semibold text-slate-500">Train:</span>{' '}
                  <span className="font-bold text-slate-900">{railInfo.train}</span>
                </p>
              )}
              {railInfo.from && (
                <p>
                  <span className="font-semibold text-slate-500">From:</span>{' '}
                  <span className="font-semibold text-slate-900">{railInfo.from}</span>
                </p>
              )}
              {railInfo.to && (
                <p>
                  <span className="font-semibold text-slate-500">To:</span>{' '}
                  <span className="font-semibold text-slate-900">{railInfo.to}</span>
                </p>
              )}
              {railInfo.date && (
                <p>
                  <span className="font-semibold text-slate-500">Date:</span>{' '}
                  <span className="font-semibold text-slate-900">{railInfo.date}</span>
                </p>
              )}
              {railInfo.departure && (
                <p>
                  <span className="font-semibold text-slate-500">Departure:</span>{' '}
                  <span className="font-semibold text-slate-900">{railInfo.departure}</span>
                </p>
              )}
              {railInfo.pnr && (
                <p>
                  <span className="font-semibold text-slate-500">PNR:</span>{' '}
                  <span className="font-mono font-bold text-sky-950">{railInfo.pnr}</span>
                </p>
              )}
              {railInfo.coachSeat && (
                <p>
                  <span className="font-semibold text-slate-500">Seat:</span>{' '}
                  <span className="font-semibold text-slate-900">{railInfo.coachSeat}</span>
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-base font-extrabold text-slate-900 leading-snug">
              {message.title}
            </h2>
            <p className="text-xs font-medium text-slate-500">
              {message.sender} · {message.dateLabel}
            </p>
            <p className="text-sm text-slate-700 line-clamp-2">{summaryText}</p>
          </div>
        )}
      </button>
    </section>
  );
};
