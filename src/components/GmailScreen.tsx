import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Calendar,
  ChevronDown,
  ChevronRight,
  Globe,
  Link2,
  Loader2,
  Mail,
  Paperclip,
  Pause,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ConnectedGmailAccount,
  GmailCategoryFilter,
  GmailConnectionMode,
  GmailDateFilterPreset,
  GmailEmailCategory,
  GmailEmailItem,
  GmailSecondaryFilter,
  LanguageCode,
} from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';
import {
  GMAIL_CATEGORY_OPTIONS,
  GMAIL_OLDER_GROUP_META,
  type GmailOlderGroupKey,
  getGmailTimeBucket,
  matchesGmailDateFilter,
} from '../services/gmailClassifier';
import { getLanguageDisplayLabel } from '../services/newsletterAudioService';
import { useGmailAudioPlayer } from '../services/gmailSpeechService';

interface GmailScreenProps {
  emails: GmailEmailItem[];
  savedEmailIds: Set<string>;
  connectedAccounts: ConnectedGmailAccount[];
  gmailMode: GmailConnectionMode;
  selectedAccountFilter: 'all' | string;
  onSelectAccountFilter: (accountId: 'all' | string) => void;
  isSyncing: boolean;
  syncError: string | null;
  hasMorePages: boolean;
  isLoadingMore: boolean;
  language: LanguageCode;
  speechRate: number;
  onChangeLanguage?: (lang: LanguageCode) => void;
  onRefresh: () => void;
  onLoadMore: () => void;
  onSearchServer?: (query: string) => void;
  onConnectGmail: () => void;
  onEnableDemoGmail: () => void;
  onManageAccounts: () => void;
  onOpenEmail: (email: GmailEmailItem) => void;
  onToggleSaveEmail: (email: GmailEmailItem) => void;
  onDeleteEmail: (
    email: GmailEmailItem
  ) => Promise<{ ok: boolean; insufficientScope?: boolean; accountId?: string; error?: string }>;
  onGrantDeletePermission: (accountId: string) => Promise<void>;
}

const DATE_PRESET_OPTIONS: Array<{ id: GmailDateFilterPreset; label: string }> = [
  { id: 'all', label: 'All Dates' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_7_days', label: 'Last 7 Days' },
  { id: 'last_30_days', label: 'Last 30 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'previous_month', label: 'Previous Month' },
  { id: 'custom', label: 'Custom Date Range' },
];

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

export const GmailScreen: React.FC<GmailScreenProps> = ({
  emails,
  savedEmailIds,
  connectedAccounts,
  gmailMode,
  selectedAccountFilter,
  onSelectAccountFilter,
  isSyncing,
  syncError,
  hasMorePages,
  isLoadingMore,
  language,
  speechRate,
  onChangeLanguage,
  onRefresh,
  onLoadMore,
  onSearchServer,
  onConnectGmail,
  onEnableDemoGmail,
  onManageAccounts,
  onOpenEmail,
  onToggleSaveEmail,
  onDeleteEmail,
  onGrantDeletePermission,
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<GmailCategoryFilter>('All Emails');
  const [secondaryFilter, setSecondaryFilter] =
    useState<GmailSecondaryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilterOpen, setDateFilterOpen] = useState(false);
  const [datePreset, setDatePreset] = useState<GmailDateFilterPreset>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  const [collapsedGroups, setCollapsedGroups] = useState<Record<GmailOlderGroupKey, boolean>>({
    yesterday: false,
    previous_7_days: false,
    previous_30_days: false,
    older: false,
  });

  const [confirmDeleteEmail, setConfirmDeleteEmail] = useState<GmailEmailItem | null>(null);
  const [deletingEmail, setDeletingEmail] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const [insufficientScopeAccountId, setInsufficientScopeAccountId] = useState<string | null>(null);
  const [grantingScope, setGrantingScope] = useState(false);

  const audio = useGmailAudioPlayer({
    defaultLanguage: language,
    defaultSpeechRate: speechRate,
    onChangeLanguage,
  });

  // Stop audio when emails list becomes empty/disconnected
  useEffect(() => {
    if (gmailMode === 'disconnected' && audio.playbackStatus !== 'idle') {
      audio.stop();
    }
  }, [gmailMode, audio]);

  useEffect(() => {
    if (!confirmDeleteEmail) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deletingEmail) {
        setConfirmDeleteEmail(null);
        setDeleteModalError(null);
        setInsufficientScopeAccountId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmDeleteEmail, deletingEmail]);

  const accountScopedEmails = useMemo(() => {
    const sorted = [...emails].sort((a, b) => b.receivedAtMs - a.receivedAtMs);
    if (selectedAccountFilter === 'all') return sorted;
    return sorted.filter((em) => em.accountId === selectedAccountFilter);
  }, [emails, selectedAccountFilter]);

  const searchAndDateScopedEmails = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();
    return accountScopedEmails.filter((em) => {
      if (!matchesGmailDateFilter(em.receivedAtMs, datePreset, customStartDate, customEndDate, now)) {
        return false;
      }
      if (!q) return true;
      return (
        em.subject.toLowerCase().includes(q) ||
        em.senderName.toLowerCase().includes(q) ||
        em.senderEmail.toLowerCase().includes(q) ||
        em.snippet.toLowerCase().includes(q) ||
        (em.textBody ?? '').toLowerCase().includes(q) ||
        em.category.toLowerCase().includes(q) ||
        em.dateLabel.toLowerCase().includes(q) ||
        (em.extractedInfo ?? '').toLowerCase().includes(q)
      );
    });
  }, [accountScopedEmails, searchQuery, datePreset, customStartDate, customEndDate]);

  const categoryCounts = useMemo(() => {
    const map = new Map<GmailCategoryFilter, number>();
    for (const cat of GMAIL_CATEGORY_OPTIONS) {
      map.set(cat, 0);
    }
    map.set('All Emails', searchAndDateScopedEmails.length);
    for (const em of searchAndDateScopedEmails) {
      map.set(em.category, (map.get(em.category) ?? 0) + 1);
    }
    return map;
  }, [searchAndDateScopedEmails]);

  const categoryFilteredEmails = useMemo(() => {
    if (selectedCategory === 'All Emails') return searchAndDateScopedEmails;
    return searchAndDateScopedEmails.filter((em) => em.category === selectedCategory);
  }, [searchAndDateScopedEmails, selectedCategory]);

  const secondaryCounts = useMemo(() => {
    let unread = 0;
    let read = 0;
    let saved = 0;
    let attachments = 0;
    for (const em of categoryFilteredEmails) {
      if (em.isUnread) unread += 1;
      else read += 1;
      if (savedEmailIds.has(em.id)) saved += 1;
      if (em.hasAttachments) attachments += 1;
    }
    return {
      all: categoryFilteredEmails.length,
      unread,
      read,
      saved,
      attachments,
    };
  }, [categoryFilteredEmails, savedEmailIds]);

  const visibleEmails = useMemo(() => {
    switch (secondaryFilter) {
      case 'unread':
        return categoryFilteredEmails.filter((em) => em.isUnread);
      case 'read':
        return categoryFilteredEmails.filter((em) => !em.isUnread);
      case 'saved':
        return categoryFilteredEmails.filter((em) => savedEmailIds.has(em.id));
      case 'attachments':
        return categoryFilteredEmails.filter((em) => em.hasAttachments);
      default:
        return categoryFilteredEmails;
    }
  }, [categoryFilteredEmails, secondaryFilter, savedEmailIds]);

  // Divide strictly into Today's Emails (top) and Older Emails (grouped below) with zero duplicates
  const { todaysEmails, olderGroups } = useMemo(() => {
    const now = new Date();
    const today: GmailEmailItem[] = [];
    const grouped: Record<GmailOlderGroupKey, GmailEmailItem[]> = {
      yesterday: [],
      previous_7_days: [],
      previous_30_days: [],
      older: [],
    };
    const seen = new Set<string>();

    for (const em of visibleEmails) {
      if (seen.has(em.id)) continue;
      seen.add(em.id);
      const bucket = getGmailTimeBucket(em.receivedAtMs, now);
      if (bucket === 'today') {
        today.push(em);
      } else {
        grouped[bucket].push(em);
      }
    }

    return {
      todaysEmails: today,
      olderGroups: GMAIL_OLDER_GROUP_META.map((meta) => ({
        key: meta.key,
        label: meta.label,
        items: grouped[meta.key],
      })).filter((g) => g.items.length > 0),
    };
  }, [visibleEmails]);

  const activeDateLabel = useMemo(() => {
    if (datePreset === 'custom') {
      if (customStartDate && customEndDate) {
        return `${customStartDate} to ${customEndDate}`;
      }
      if (customStartDate) return `From ${customStartDate}`;
      if (customEndDate) return `Until ${customEndDate}`;
      return 'Custom Date Range';
    }
    return DATE_PRESET_OPTIONS.find((p) => p.id === datePreset)?.label ?? 'All Dates';
  }, [datePreset, customStartDate, customEndDate]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    datePreset !== 'all' ||
    selectedCategory !== 'All Emails' ||
    secondaryFilter !== 'all' ||
    selectedAccountFilter !== 'all';

  const clearAllFilters = () => {
    setSearchQuery('');
    setDatePreset('all');
    setCustomStartDate('');
    setCustomEndDate('');
    setDateFilterOpen(false);
    setSelectedCategory('All Emails');
    setSecondaryFilter('all');
    onSelectAccountFilter('all');
  };

  const toggleOlderGroup = (key: GmailOlderGroupKey) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteEmail || deletingEmail) return;
    setDeletingEmail(true);
    setDeleteModalError(null);
    setInsufficientScopeAccountId(null);

    try {
      const result = await onDeleteEmail(confirmDeleteEmail);
      if (result.ok) {
        if (audio.playingEmailId === confirmDeleteEmail.id) {
          audio.stop();
        }
        setConfirmDeleteEmail(null);
      } else {
        setDeleteModalError(
          result.error || 'Could not delete this email from Gmail.'
        );
        if (result.insufficientScope && result.accountId) {
          setInsufficientScopeAccountId(result.accountId);
        }
      }
    } finally {
      setDeletingEmail(false);
    }
  };

  const handleGrantScopeAndRetry = async () => {
    if (!insufficientScopeAccountId || grantingScope) return;
    setGrantingScope(true);
    setDeleteModalError(null);
    try {
      await onGrantDeletePermission(insufficientScopeAccountId);
      setInsufficientScopeAccountId(null);
    } catch (err) {
      setDeleteModalError(
        err instanceof Error
          ? err.message
          : 'Could not update Gmail delete permission.'
      );
    } finally {
      setGrantingScope(false);
    }
  };

  const renderEmailCard = (email: GmailEmailItem) => {
    const isSaved = savedEmailIds.has(email.id);
    const isThisPlaying = audio.playingEmailId === email.id && audio.playbackStatus !== 'idle';

    return (
      <article
        key={email.id}
        data-testid={`gmail-card-${email.id}`}
        onClick={() => onOpenEmail(email)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenEmail(email);
          }
        }}
        tabIndex={0}
        role="button"
        aria-label={`Open email from ${email.senderName}: ${email.subject}`}
        className={`p-4 sm:p-5 rounded-3xl border transition-colors cursor-pointer space-y-3 ${
          isThisPlaying
            ? 'bg-teal-50/40 border-teal-400 shadow-sm'
            : email.isUnread
              ? 'bg-white border-teal-200 hover:bg-slate-50/80 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50'
        }`}
      >
        {/* Top Section: Sender name, email, received date/time, category & unread indicator */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              {email.isUnread && (
                <span
                  aria-label="Unread email"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-700 text-white text-[11px] font-bold"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  Unread
                </span>
              )}
              <span className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {email.senderName}
              </span>
              {email.senderEmail && (
                <span className="text-xs text-slate-500 truncate max-w-full">
                  &lt;{email.senderEmail}&gt;
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 tabular-nums">
              <span>
                {email.dateLabel} · {email.timeLabel}
              </span>
              {email.hasAttachments && (
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  <span>
                    {email.attachments.length}{' '}
                    {email.attachments.length === 1 ? 'attachment' : 'attachments'}
                  </span>
                </span>
              )}
              {selectedAccountFilter === 'all' &&
                connectedAccounts.length > 1 &&
                email.accountEmail && (
                  <span className="font-semibold text-teal-800 truncate">
                    In: {email.accountEmail}
                  </span>
                )}
              {email.isDemo && (
                <span className="font-semibold text-amber-800">Demo Sample</span>
              )}
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 ${getCategoryBadgeClasses(
              email.category
            )}`}
          >
            {email.category}
          </span>
        </div>

        {/* Middle Section: Subject, short preview, extracted highlight */}
        <div className="space-y-1.5">
          <h3
            className={`text-base sm:text-lg leading-snug ${
              email.isUnread ? 'font-extrabold text-slate-900' : 'font-bold text-slate-900'
            }`}
          >
            {email.subject || '(No subject)'}
          </h3>
          {email.snippet && (
            <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
              {email.snippet}
            </p>
          )}
          {email.extractedInfo && (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-900 bg-teal-50 border border-teal-200 rounded-xl px-2.5 py-1">
              <Sparkles className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span>{email.extractedInfo}</span>
            </p>
          )}
        </div>

        {/* Action Section: Save, Listen, Delete */}
        <div
          className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Save Email */}
            <button
              type="button"
              onClick={() => onToggleSaveEmail(email)}
              aria-pressed={isSaved}
              aria-label={isSaved ? 'Remove email from saved' : 'Save email'}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors ${
                isSaved
                  ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {isSaved ? (
                <BookmarkCheck className="w-4 h-4 text-amber-700 shrink-0" />
              ) : (
                <Bookmark className="w-4 h-4 text-slate-600 shrink-0" />
              )}
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>

            {/* 2. Listen to Email */}
            {!isThisPlaying ? (
              <button
                type="button"
                onClick={() => void audio.startEmailAudio(email, 'preview')}
                aria-label={`Listen to email ${email.subject}`}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>Listen</span>
              </button>
            ) : (
              <div className="inline-flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={audio.pauseOrResume}
                  disabled={audio.playbackStatus === 'loading'}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  {audio.playbackStatus === 'loading' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Preparing...</span>
                    </>
                  ) : audio.playbackStatus === 'playing' ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 shrink-0" />
                      <span>Resume</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={audio.stop}
                  aria-label="Stop listening"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-300 text-slate-800 hover:text-rose-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1 transition-colors"
                >
                  <Square className="w-3.5 h-3.5 shrink-0" />
                  <span>Stop</span>
                </button>

                <span className="text-xs font-bold text-teal-800 px-1.5">
                  {audio.playbackStatus === 'playing'
                    ? 'Playing'
                    : audio.playbackStatus === 'paused'
                      ? 'Paused'
                      : 'Loading'}
                </span>
              </div>
            )}

            {/* 3. Delete Email */}
            <button
              type="button"
              onClick={() => {
                setDeleteModalError(null);
                setInsufficientScopeAccountId(null);
                setConfirmDeleteEmail(email);
              }}
              aria-label={`Delete email ${email.subject}`}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-slate-700 hover:text-rose-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Delete</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenEmail(email)}
            className="min-h-[38px] px-3 rounded-xl text-xs font-bold text-teal-800 hover:bg-teal-50 inline-flex items-center gap-1 transition-colors"
          >
            <span>Open</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </article>
    );
  };

  if (gmailMode === 'disconnected') {
    return (
      <div className="space-y-5">
        <section className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
            <Mail className="w-7 h-7 text-rose-600" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Connect Your Gmail Account
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              View your inbox organised into Today&apos;s Emails and Older Emails, categorize messages automatically, save important emails, and listen in your preferred language.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onConnectGmail}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm sm:text-base font-bold inline-flex items-center gap-2 transition-colors"
            >
              <Mail className="w-4 h-4" />
              <span>Connect Gmail</span>
            </button>
            <button
              type="button"
              onClick={onManageAccounts}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm sm:text-base font-bold inline-flex items-center gap-2 transition-colors"
            >
              <Link2 className="w-4 h-4" />
              <span>Manage Connected Accounts</span>
            </button>
            <button
              type="button"
              onClick={onEnableDemoGmail}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-bold transition-colors"
            >
              Preview Demo Gmail
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Connected Account Switcher & Sync Bar */}
      <section className="p-4 rounded-3xl bg-white border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5 text-rose-600" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900 truncate">
                {gmailMode === 'demo_simulated'
                  ? 'Demo Gmail Preview'
                  : connectedAccounts.length === 1
                    ? connectedAccounts[0].email
                    : `${connectedAccounts.length} Gmail Accounts Connected`}
              </p>
              <p className="text-xs text-slate-600 tabular-nums">
                {accountScopedEmails.length} emails loaded
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {gmailMode === 'oauth_live' && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isSyncing}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-900 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Syncing...' : 'Refresh'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onManageAccounts}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Link2 className="w-4 h-4 text-teal-700" />
              <span>Manage Accounts</span>
            </button>
          </div>
        </div>

        {/* Multi-account switcher when 2+ Gmail accounts are connected */}
        {connectedAccounts.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onSelectAccountFilter('all')}
              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                selectedAccountFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Accounts ({emails.length})
            </button>
            {connectedAccounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => onSelectAccountFilter(acc.id)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  selectedAccountFilter === acc.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {acc.email}
              </button>
            ))}
          </div>
        )}

        {syncError && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-rose-900">
            <span className="inline-flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-700" />
              <span>{syncError}</span>
            </span>
            <button
              type="button"
              onClick={onManageAccounts}
              className="px-3 py-1.5 rounded-xl bg-white border border-rose-300 text-xs font-bold text-rose-900 hover:bg-rose-100"
            >
              Reconnect Account
            </button>
          </div>
        )}
      </section>

      {/* Active Audio Playback Bar (when listening from list view) */}
      {audio.playingEmailId && audio.playbackStatus !== 'idle' && (
        <section
          aria-label="Active email audio player"
          className="p-4 rounded-3xl bg-teal-50 border border-teal-200 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              {audio.playbackStatus === 'loading' ? (
                <Loader2 className="w-4 h-4 text-teal-700 animate-spin shrink-0" />
              ) : (
                <Volume2 className="w-4 h-4 text-teal-700 shrink-0" />
              )}
              <span>{audio.statusMessage || 'Reading email'}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 bg-white border border-teal-200 rounded-xl px-2.5 py-1">
                <Globe className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <select
                  aria-label="Listen language"
                  value={audio.listenLanguage}
                  onChange={(e) => audio.changeLanguage(e.target.value as LanguageCode)}
                  className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {getLanguageDisplayLabel(l.code)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={audio.pauseOrResume}
                disabled={audio.playbackStatus === 'loading'}
                className="min-h-[36px] px-3 py-1 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {audio.playbackStatus === 'playing' ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Resume</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={audio.stop}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-300 text-slate-800 text-xs font-bold inline-flex items-center gap-1"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            </div>
          </div>

          {audio.audioError && (
            <p className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
              {audio.audioError}
            </p>
          )}
        </section>
      )}

      {/* Search Bar & Date Filter Button (Part 6) */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search emails, sender, subject, keywords..."
              aria-label="Search emails"
              className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl bg-white border border-slate-200 text-sm sm:text-base text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDateFilterOpen((prev) => !prev)}
              aria-expanded={dateFilterOpen}
              className={`min-h-[48px] px-4 py-2 rounded-2xl border text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                datePreset !== 'all' || dateFilterOpen
                  ? 'bg-teal-50 border-teal-300 text-teal-900'
                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Calendar className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{activeDateLabel}</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="min-h-[48px] px-3.5 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <X className="w-4 h-4" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Optional server-side search prompt when typing a search query in live Gmail */}
        {gmailMode === 'oauth_live' &&
          searchQuery.trim().length >= 2 &&
          onSearchServer && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-100 border border-slate-200 text-xs">
              <span className="text-slate-700 font-medium">
                Looking for older emails matching &ldquo;{searchQuery.trim()}&rdquo;?
              </span>
              <button
                type="button"
                onClick={() => onSearchServer(searchQuery.trim())}
                disabled={isSyncing}
                className="px-3 py-1 rounded-xl bg-white hover:bg-teal-50 border border-slate-300 font-bold text-teal-800 whitespace-nowrap"
              >
                Search Gmail Server
              </button>
            </div>
          )}

        {/* Expandable Date Filter Picker */}
        {dateFilterOpen && (
          <section
            aria-label="Date filter options"
            className="p-4 rounded-3xl bg-white border border-slate-200 space-y-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              {DATE_PRESET_OPTIONS.map((opt) => {
                const active = datePreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDatePreset(opt.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {datePreset === 'custom' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-slate-700">Start Date</span>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-slate-700">End Date</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </label>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Category Filter Pills (Part 3 — matches Mere Messages style) */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Gmail categories"
      >
        {GMAIL_CATEGORY_OPTIONS.map((cat) => {
          const count = categoryCounts.get(cat) ?? 0;
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Secondary Status Filters (Part 7) */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Email status filters"
      >
        {(
          [
            { id: 'all', label: `All Emails (${secondaryCounts.all})` },
            { id: 'unread', label: `Unread (${secondaryCounts.unread})` },
            { id: 'read', label: `Read (${secondaryCounts.read})` },
            { id: 'saved', label: `Saved Emails (${secondaryCounts.saved})` },
            { id: 'attachments', label: `Attachments (${secondaryCounts.attachments})` },
          ] as Array<{ id: GmailSecondaryFilter; label: string }>
        ).map((tab) => {
          const active = secondaryFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSecondaryFilter(tab.id)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                active
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Loading skeleton when initial sync is running and list is empty */}
      {isSyncing && emails.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
          <Loader2 className="w-7 h-7 animate-spin text-teal-700 mx-auto" />
          <p className="text-sm sm:text-base font-bold text-slate-800">
            Loading and categorizing your Gmail inbox...
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* SECTION A: Today's Emails (Always at the top) */}
          <section aria-label="Today's Emails" className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums">
                Today&apos;s Emails ({todaysEmails.length})
              </h2>
            </div>

            {todaysEmails.length === 0 ? (
              <div className="p-5 rounded-3xl bg-white border border-slate-200 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No emails received today matching your current filters.
                </p>
              </div>
            ) : (
              <div className="space-y-3">{todaysEmails.map(renderEmailCard)}</div>
            )}
          </section>

          {/* SECTION B: Older Emails (Below Today's Emails, collapsible date groups newest first) */}
          <section aria-label="Older Emails" className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums">
                Older Emails (
                {olderGroups.reduce((sum, group) => sum + group.items.length, 0)})
              </h2>
            </div>

            {olderGroups.length === 0 ? (
              <div className="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">
                  No older emails found matching your current filters.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="min-h-[40px] px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {olderGroups.map((group) => {
                  const isCollapsed = collapsedGroups[group.key];
                  return (
                    <div key={group.key} className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => toggleOlderGroup(group.key)}
                        aria-expanded={!isCollapsed}
                        className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-between gap-3 text-left transition-colors"
                      >
                        <span className="text-sm sm:text-base font-extrabold text-slate-800 tabular-nums">
                          {group.label} ({group.items.length})
                        </span>
                        {isCollapsed ? (
                          <ChevronRight className="w-5 h-5 text-slate-600 shrink-0" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-slate-600 shrink-0" />
                        )}
                      </button>

                      {!isCollapsed && (
                        <div className="space-y-3">{group.items.map(renderEmailCard)}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Load More Older Emails Pagination */}
          {gmailMode === 'oauth_live' && hasMorePages && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={isLoadingMore}
                className="min-h-[46px] px-6 py-2.5 rounded-2xl bg-white hover:bg-slate-50 disabled:opacity-60 border border-slate-300 text-slate-900 text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                {isLoadingMore ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
                    <span>Loading older emails...</span>
                  </>
                ) : (
                  <span>Load More Emails</span>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog (Part 5) */}
      {confirmDeleteEmail && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gmail-delete-confirm-title"
        >
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-700" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3
                  id="gmail-delete-confirm-title"
                  className="text-lg font-extrabold text-slate-900"
                >
                  Are you sure you want to delete this email?
                </h3>
                <p className="text-xs sm:text-sm text-slate-600">
                  This will move the email from <strong className="text-slate-900">{confirmDeleteEmail.senderName}</strong> ({confirmDeleteEmail.subject || 'No subject'}) to Gmail Trash.
                </p>
              </div>
            </div>

            {deleteModalError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2.5 text-xs sm:text-sm text-rose-900">
                <p className="font-semibold">{deleteModalError}</p>
                {insufficientScopeAccountId && (
                  <button
                    type="button"
                    onClick={() => void handleGrantScopeAndRetry()}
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
                  if (!deletingEmail) {
                    setConfirmDeleteEmail(null);
                    setDeleteModalError(null);
                    setInsufficientScopeAccountId(null);
                  }
                }}
                disabled={deletingEmail}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-900 text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deletingEmail}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2"
              >
                {deletingEmail ? (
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
