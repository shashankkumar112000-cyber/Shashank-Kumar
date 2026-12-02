import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Calendar,
  FileText,
  Globe,
  Loader2,
  Mail,
  Minus,
  Paperclip,
  Pause,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import type { GmailEmailCategory, GmailEmailItem, LanguageCode } from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';
import { formatAttachmentSize } from '../services/gmailClassifier';
import { getLanguageDisplayLabel } from '../services/newsletterAudioService';
import { useGmailAudioPlayer } from '../services/gmailSpeechService';
import {
  DEFAULT_SPEECH_RATE,
  MAX_SPEECH_RATE,
  MIN_SPEECH_RATE,
  SPEECH_RATE_STEP,
  formatSpeechRate,
} from '../services/voiceService';
import { SafeNewsletterContent } from './SafeNewsletterContent';

interface GmailDetailScreenProps {
  email: GmailEmailItem;
  isSaved: boolean;
  defaultLanguage?: LanguageCode;
  defaultSpeechRate?: number;
  onChangeLanguage?: (lang: LanguageCode) => void;
  onBack: () => void;
  onToggleSave: (email: GmailEmailItem) => void;
  onDelete: (
    email: GmailEmailItem
  ) => Promise<{ ok: boolean; insufficientScope?: boolean; accountId?: string; error?: string }>;
  onGrantDeletePermission: (accountId: string) => Promise<void>;
}

function getCategoryBadgeClasses(category: GmailEmailCategory): string {
  switch (category) {
    case 'Personal':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'Offers & Promotions':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'Professional / Work':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'Social':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'Finance & Banking':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Travel & Bookings':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export const GmailDetailScreen: React.FC<GmailDetailScreenProps> = ({
  email,
  isSaved,
  defaultLanguage = 'hinglish',
  defaultSpeechRate = DEFAULT_SPEECH_RATE,
  onChangeLanguage,
  onBack,
  onToggleSave,
  onDelete,
  onGrantDeletePermission,
}) => {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [insufficientScopeAccountId, setInsufficientScopeAccountId] = useState<string | null>(null);
  const [grantingScope, setGrantingScope] = useState(false);

  const audio = useGmailAudioPlayer({
    defaultLanguage,
    defaultSpeechRate,
    onChangeLanguage,
  });

  useEffect(() => {
    audio.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email.id]);

  useEffect(() => {
    return () => {
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!confirmDeleteOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        setConfirmDeleteOpen(false);
        setDeleteError(null);
        setInsufficientScopeAccountId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmDeleteOpen, deleting]);

  const handleBack = () => {
    audio.stop();
    onBack();
  };

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    setInsufficientScopeAccountId(null);

    try {
      const result = await onDelete(email);
      if (result.ok) {
        audio.stop();
        setConfirmDeleteOpen(false);
        onBack();
      } else {
        setDeleteError(result.error || 'Could not delete this email from Gmail.');
        if (result.insufficientScope && result.accountId) {
          setInsufficientScopeAccountId(result.accountId);
        }
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleGrantScope = async () => {
    if (!insufficientScopeAccountId || grantingScope) return;
    setGrantingScope(true);
    setDeleteError(null);
    try {
      await onGrantDeletePermission(insufficientScopeAccountId);
      setInsufficientScopeAccountId(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Could not update Gmail delete permission.'
      );
    } finally {
      setGrantingScope(false);
    }
  };

  const totalSections = audio.activeSections.length;
  const progressPercent =
    audio.activeSectionIndex !== null && totalSections > 0
      ? Math.round(((audio.activeSectionIndex + 1) / totalSections) * 100)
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
          <span>Back to Gmail</span>
        </button>
      </div>

      {/* Email Detail Article */}
      <article className="p-5 sm:p-8 rounded-3xl bg-white border border-slate-200 space-y-6">
        <header className="space-y-4 pb-5 border-b border-slate-100">
          {/* Badges: Category, Unread/Read, Account */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 rounded-xl border text-xs font-bold ${getCategoryBadgeClasses(
                email.category
              )}`}
            >
              {email.category}
            </span>
            <span
              className={`px-2.5 py-1 rounded-xl border text-xs font-bold ${
                email.isUnread
                  ? 'bg-teal-700 border-teal-700 text-white'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {email.isUnread ? 'Unread' : 'Read'}
            </span>
            {email.accountEmail && (
              <span className="text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-xl px-2.5 py-1">
                Account: {email.accountEmail}
              </span>
            )}
          </div>

          {/* Subject */}
          <h2
            className={`text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight transition-colors ${
              audio.isSubjectHighlighted
                ? 'bg-amber-50 ring-2 ring-amber-300 rounded-2xl px-3 py-2 -mx-3'
                : ''
            }`}
          >
            {email.subject || '(No subject)'}
          </h2>

          {/* Sender, Recipient, Received Date & Time */}
          <div className="space-y-1.5 text-xs sm:text-sm text-slate-600">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                <User className="w-4 h-4 text-teal-700 shrink-0" />
                <span>From: {email.senderName}</span>
              </span>
              {email.senderEmail && (
                <span className="text-slate-500 break-all">&lt;{email.senderEmail}&gt;</span>
              )}
            </div>

            {email.toRecipients && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <span>To: {email.toRecipients}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-slate-500 tabular-nums">
              <Calendar className="w-4 h-4 shrink-0" />
              <span>
                Received {email.dateLabel} at {email.timeLabel}
              </span>
            </div>
          </div>

          {/* Extracted Relevant Info */}
          {email.extractedInfo && (
            <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm font-bold text-teal-950">
                Key Information: {email.extractedInfo}
              </p>
            </div>
          )}

          {/* Attachments List */}
          {email.attachments.length > 0 && (
            <section
              aria-label="Email attachments"
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 uppercase tracking-wide">
                <Paperclip className="w-4 h-4 text-slate-600" />
                <span>
                  Attachments ({email.attachments.length})
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {email.attachments.map((att, idx) => (
                  <div
                    key={`${att.attachmentId || att.filename}-${idx}`}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-teal-700 shrink-0" />
                      <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                        {att.filename}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-500 whitespace-nowrap tabular-nums">
                      {formatAttachmentSize(att.sizeBytes)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Primary Actions: Save, Listen (complete content), Language selector, Delete */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onToggleSave(email)}
              aria-pressed={isSaved}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl border text-sm font-bold inline-flex items-center gap-2 transition-colors ${
                isSaved
                  ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              {isSaved ? (
                <BookmarkCheck className="w-5 h-5 text-amber-700 shrink-0" />
              ) : (
                <Bookmark className="w-5 h-5 text-slate-600 shrink-0" />
              )}
              <span>{isSaved ? 'Saved' : 'Save Email'}</span>
            </button>

            <button
              type="button"
              onClick={() => void audio.startEmailAudio(email, 'full', audio.listenLanguage, 0)}
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm sm:text-base font-bold inline-flex items-center gap-2 transition-colors shadow-sm"
            >
              {audio.playbackStatus === 'loading' ? (
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              ) : (
                <Volume2 className="w-5 h-5 shrink-0" />
              )}
              <span>Listen to Email</span>
            </button>

            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-3 py-1.5 min-h-[44px]">
              <Globe className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <label
                htmlFor="gmail-detail-listen-language"
                className="text-xs sm:text-sm font-bold text-slate-700 whitespace-nowrap"
              >
                Listen in:
              </label>
              <select
                id="gmail-detail-listen-language"
                value={audio.listenLanguage}
                onChange={(e) => audio.changeLanguage(e.target.value as LanguageCode)}
                className="bg-transparent text-sm font-bold text-slate-900 focus:outline-none pr-1 min-h-[36px] cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {getLanguageDisplayLabel(lang.code)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setInsufficientScopeAccountId(null);
                setConfirmDeleteOpen(true);
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-300 text-slate-800 hover:text-rose-800 text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Delete Email</span>
            </button>
          </div>

          {/* Full Email Audio Controls Bar */}
          {audio.playbackStatus !== 'idle' && (
            <section
              aria-label="Email audio playback controls"
              className="mt-2 p-4 sm:p-5 rounded-2xl bg-slate-50 border border-teal-200 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  {audio.playbackStatus === 'loading' ? (
                    <Loader2 className="w-4 h-4 text-teal-700 animate-spin shrink-0" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-teal-700 shrink-0" />
                  )}
                  <span>{audio.statusMessage || 'Playing email'}</span>
                </div>
                {totalSections > 0 && (
                  <span className="text-xs sm:text-sm font-bold text-teal-800 tabular-nums">
                    Section {(audio.activeSectionIndex ?? 0) + 1} of {totalSections}
                  </span>
                )}
              </div>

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

              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={audio.pauseOrResume}
                    disabled={audio.playbackStatus === 'loading'}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    {audio.playbackStatus === 'playing' ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pause</span>
                      </>
                    ) : audio.playbackStatus === 'paused' ? (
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
                    onClick={audio.stop}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-300 text-slate-800 hover:text-rose-800 text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <Square className="w-4 h-4" />
                    <span>Stop</span>
                  </button>
                </div>

                {/* Speed Control */}
                <div className="flex flex-wrap items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-3 py-2">
                  <span className="text-xs font-bold text-slate-600">Speed</span>
                  <button
                    type="button"
                    onClick={() => audio.setPlaybackRate(audio.playbackRate - SPEECH_RATE_STEP)}
                    disabled={audio.playbackRate <= MIN_SPEECH_RATE}
                    aria-label="Decrease playback speed"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-800"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="range"
                    min={MIN_SPEECH_RATE}
                    max={MAX_SPEECH_RATE}
                    step={SPEECH_RATE_STEP}
                    value={audio.playbackRate}
                    onChange={(e) => audio.setPlaybackRate(Number(e.target.value))}
                    aria-label="Email playback speed"
                    className="w-28 sm:w-36 accent-teal-700 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => audio.setPlaybackRate(audio.playbackRate + SPEECH_RATE_STEP)}
                    disabled={audio.playbackRate >= MAX_SPEECH_RATE}
                    aria-label="Increase playback speed"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-800"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="text-xs sm:text-sm font-extrabold text-teal-800 tabular-nums min-w-[68px] text-right">
                    {formatSpeechRate(audio.playbackRate)}× Speed
                  </span>
                </div>
              </div>

              {audio.audioError && (
                <p className="text-xs sm:text-sm font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  {audio.audioError}
                </p>
              )}
            </section>
          )}
        </header>

        {/* Full Safe Sanitized Email Body */}
        <div className="max-w-none">
          <SafeNewsletterContent
            htmlBody={email.htmlBody}
            textBody={email.textBody}
            fallbackSnippet={email.snippet}
            activeBlockIndex={audio.activeBodyBlockIndex}
          />
        </div>
      </article>

      {/* Delete Confirmation Modal */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gmail-detail-delete-confirm-title"
        >
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-700" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3
                  id="gmail-detail-delete-confirm-title"
                  className="text-lg font-extrabold text-slate-900"
                >
                  Are you sure you want to delete this email?
                </h3>
                <p className="text-xs sm:text-sm text-slate-600">
                  This will move <strong className="text-slate-900">{email.subject || 'this email'}</strong> to Gmail Trash.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2.5 text-xs sm:text-sm text-rose-900">
                <p className="font-semibold">{deleteError}</p>
                {insufficientScopeAccountId && (
                  <button
                    type="button"
                    onClick={() => void handleGrantScope()}
                    disabled={grantingScope}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {grantingScope ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Updating permission...</span>
                      </>
                    ) : (
                      <span>Grant Delete Permission</span>
                    )}
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (!deleting) {
                    setConfirmDeleteOpen(false);
                    setDeleteError(null);
                    setInsufficientScopeAccountId(null);
                  }
                }}
                disabled={deleting}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-900 text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
