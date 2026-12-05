import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BookmarkCheck,
  CalendarClock,
  Check,
  ClipboardList,
  IndianRupee,
  Mail,
  MessageSquareText,
  Newspaper,
  Plus,
  RotateCcw,
  Sparkles,
  Tag,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AudioDigestPreferences,
  CustomTracker,
  HomeFeatureId,
  LanguageCode,
} from '../types/vaani';
import { getUiCopy } from '../data/demoData';

interface AudioDigestSettingsModalProps {
  isOpen: boolean;
  language: LanguageCode;
  preferences: AudioDigestPreferences;
  customTrackers: CustomTracker[];
  hiddenFeatureIds: string[];
  playedCount: number;
  onClose: () => void;
  onSavePreferences: (nextPrefs: AudioDigestPreferences) => void;
  onResetListeningHistory: () => void;
}

interface FeatureChoice {
  id: HomeFeatureId;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  iconBgClass: string;
}

export const AudioDigestSettingsModal: React.FC<AudioDigestSettingsModalProps> = ({
  isOpen,
  language,
  preferences,
  customTrackers,
  hiddenFeatureIds,
  playedCount,
  onClose,
  onSavePreferences,
  onResetListeningHistory,
}) => {
  const [draft, setDraft] = useState<AudioDigestPreferences>(preferences);

  useEffect(() => {
    if (!isOpen) return;
    setDraft(preferences);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, preferences, onClose]);

  const copy = getUiCopy(language);

  const featureChoices: FeatureChoice[] = useMemo(() => {
    const builtIn: FeatureChoice[] = [
      {
        id: 'messages',
        title: copy.myMessages,
        subtitle: 'Messages',
        icon: <MessageSquareText className="w-5 h-5 text-teal-700" />,
        iconBgClass: 'bg-teal-50 border-teal-200',
      },
      {
        id: 'gmail',
        title: 'Gmail',
        subtitle: 'Recent inbox emails',
        icon: <Mail className="w-5 h-5 text-rose-700" />,
        iconBgClass: 'bg-rose-50 border-rose-200',
      },
      {
        id: 'ask_anything',
        title: copy.askAnything,
        subtitle: 'Recent voice answers',
        icon: <Sparkles className="w-5 h-5 text-sky-700" />,
        iconBgClass: 'bg-sky-50 border-sky-200',
      },
      {
        id: 'updates',
        title: copy.importantUpdates,
        subtitle: 'Urgent & important alerts',
        icon: <AlertCircle className="w-5 h-5 text-amber-800" />,
        iconBgClass: 'bg-amber-50 border-amber-200',
      },
      {
        id: 'deadlines',
        title: copy.deadlines,
        subtitle: 'Due dates & reminders',
        icon: <CalendarClock className="w-5 h-5 text-rose-700" />,
        iconBgClass: 'bg-rose-50 border-rose-200',
      },
      {
        id: 'my_activities',
        title: 'My Activities',
        subtitle: 'Bookings, pickups & tasks',
        icon: <ClipboardList className="w-5 h-5 text-cyan-700" />,
        iconBgClass: 'bg-cyan-50 border-cyan-200',
      },
      {
        id: 'money_summary',
        title: copy.moneySummary,
        subtitle: 'Money received & spent',
        icon: <IndianRupee className="w-5 h-5 text-emerald-700" />,
        iconBgClass: 'bg-emerald-50 border-emerald-200',
      },
      {
        id: 'newsletter_reader',
        title: 'Newsletter Padhein',
        subtitle: 'Subscribed newsletters',
        icon: <Newspaper className="w-5 h-5 text-amber-800" />,
        iconBgClass: 'bg-amber-50 border-amber-200',
      },
      {
        id: 'offerbox',
        title: 'OfferBox',
        subtitle: 'Deals & coupons',
        icon: <Tag className="w-5 h-5 text-rose-700" />,
        iconBgClass: 'bg-rose-50 border-rose-200',
      },
      {
        id: 'custom_space',
        title: copy.customSpace,
        subtitle: 'Your saved custom trackers',
        icon: <Plus className="w-5 h-5 text-teal-700" />,
        iconBgClass: 'bg-teal-50 border-teal-200',
      },
      {
        id: 'message_watch',
        title: copy.messageWatch,
        subtitle: 'Message Watch alerts',
        icon: <Bell className="w-5 h-5 text-indigo-700" />,
        iconBgClass: 'bg-indigo-50 border-indigo-200',
      },
      {
        id: 'family_connect',
        title: 'Family Connect',
        subtitle: 'Upcoming family updates',
        icon: <Users className="w-5 h-5 text-slate-700" />,
        iconBgClass: 'bg-slate-100 border-slate-200',
      },
    ];

    const customChoices: FeatureChoice[] = customTrackers.map((tracker) => ({
      id: `custom:${tracker.id}` as HomeFeatureId,
      title: tracker.name,
      subtitle: 'Custom Section',
      icon: <BookmarkCheck className="w-5 h-5 text-teal-700" />,
      iconBgClass: 'bg-teal-50 border-teal-200',
    }));

    return [...builtIn, ...customChoices];
  }, [copy, customTrackers]);

  if (!isOpen) return null;

  const toggleFeature = (featureId: HomeFeatureId) => {
    setDraft((prev) => {
      const exists = prev.selectedFeatureIds.includes(featureId);
      const nextIds = exists
        ? prev.selectedFeatureIds.filter((id) => id !== featureId)
        : [...prev.selectedFeatureIds, featureId];
      return {
        ...prev,
        selectedFeatureIds: nextIds,
      };
    });
  };

  const handleSelectAll = () => {
    const allIds = featureChoices.map((f) => f.id);
    setDraft((prev) => ({
      ...prev,
      selectedFeatureIds: allIds,
    }));
  };

  const selectedCount = draft.selectedFeatureIds.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-listening-heading"
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0 mt-0.5">
              <Volume2 className="w-5 h-5 text-teal-700" />
            </div>
            <div>
              <h2
                id="daily-listening-heading"
                className="text-lg sm:text-xl font-extrabold text-slate-900"
              >
                My Daily Listening
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Choose which VaaniSetu features you want to listen to.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close listening preferences"
            className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Feature selection list */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                Available Features
              </p>
              <span className="text-xs font-semibold text-teal-800 tabular-nums">
                {selectedCount} selected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {featureChoices.map((choice) => {
                const checked = draft.selectedFeatureIds.includes(choice.id);
                const isHiddenOnHome = hiddenFeatureIds.includes(choice.id);
                return (
                  <button
                    key={choice.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleFeature(choice.id)}
                    className={`min-h-[58px] p-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                      checked
                        ? 'bg-teal-50/70 border-teal-600'
                        : 'bg-white hover:bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${choice.iconBgClass}`}
                      >
                        {choice.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {choice.title}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {choice.subtitle}
                          {isHiddenOnHome ? ' · Hidden on home' : ''}
                        </p>
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-white border-slate-300 text-transparent'
                      }`}
                    >
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Listening Mode (New messages only vs All available) */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">
              Playback Selection
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, listeningMode: 'new_only' }))
                }
                className={`min-h-[54px] p-3 rounded-2xl border text-left transition-colors ${
                  draft.listeningMode === 'new_only'
                    ? 'bg-teal-50/70 border-teal-600'
                    : 'bg-white hover:bg-slate-50 border-slate-200'
                }`}
              >
                <p className="text-sm font-bold text-slate-900">
                  Listen to new messages only
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Skips items already played in previous sessions
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, listeningMode: 'all' }))}
                className={`min-h-[54px] p-3 rounded-2xl border text-left transition-colors ${
                  draft.listeningMode === 'all'
                    ? 'bg-teal-50/70 border-teal-600'
                    : 'bg-white hover:bg-slate-50 border-slate-200'
                }`}
              >
                <p className="text-sm font-bold text-slate-900">
                  Listen to all available messages
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Reads everything in your selected features
                </p>
              </button>
            </div>
          </div>

          {/* Optional Empty-Section Announcement & Listening History */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <button
              type="button"
              role="checkbox"
              aria-checked={draft.announceEmptySections}
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  announceEmptySections: !prev.announceEmptySections,
                }))
              }
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <span className="text-sm font-semibold text-slate-800">
                Announce when a selected section has no new updates
              </span>
              <span
                aria-hidden="true"
                className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                  draft.announceEmptySections
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'bg-white border-slate-300 text-transparent'
                }`}
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
              </span>
            </button>

            {playedCount > 0 && (
              <div className="flex items-center justify-between gap-3 px-1">
                <p className="text-xs text-slate-600 tabular-nums">
                  {playedCount} {playedCount === 1 ? 'item' : 'items'} already played in listening history
                </p>
                <button
                  type="button"
                  onClick={onResetListeningHistory}
                  className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Replay History</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSelectAll}
            className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-sm font-bold whitespace-nowrap transition-colors"
          >
            Select All
          </button>

          <button
            type="button"
            onClick={() => {
              onSavePreferences(draft);
              onClose();
            }}
            className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold whitespace-nowrap transition-colors"
          >
            Save Preferences
          </button>
        </div>
      </div>
    </div>
  );
};
