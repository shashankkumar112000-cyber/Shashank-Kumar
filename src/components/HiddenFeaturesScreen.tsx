import React from 'react';
import {
  AlertCircle,
  Bell,
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  ClipboardList,
  Compass,
  Eye,
  EyeOff,
  Home,
  IndianRupee,
  Mail,
  MessageSquareText,
  Newspaper,
  PartyPopper,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import type { CustomTracker, LanguageCode } from '../types/vaani';
import { getUiCopy } from '../data/demoData';

export interface HiddenFeatureMeta {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  iconBgClass: string;
  isCustom?: boolean;
}

interface HiddenFeaturesScreenProps {
  language: LanguageCode;
  hiddenFeatureIds: string[];
  customTrackers: CustomTracker[];
  onUnhideFeature: (featureId: string) => void;
  onRequestResetDashboardLayout?: () => void;
  isCustomDashboardOrder?: boolean;
  onReturnHome: () => void;
}

export const HiddenFeaturesScreen: React.FC<HiddenFeaturesScreenProps> = ({
  language,
  hiddenFeatureIds,
  customTrackers,
  onUnhideFeature,
  onRequestResetDashboardLayout,
  isCustomDashboardOrder = false,
  onReturnHome,
}) => {
  const copy = getUiCopy(language);

  const builtInCatalog: Record<string, HiddenFeatureMeta> = {
    messages: {
      id: 'messages',
      title: copy.myMessages,
      description: 'Read and listen to Banking, Bills, Health, and Government messages.',
      icon: <MessageSquareText className="w-6 h-6 text-teal-700" />,
      iconBgClass: 'bg-teal-50 border-teal-200',
    },
    gmail: {
      id: 'gmail',
      title: 'Gmail',
      description: 'Manage, save and listen to your emails in your preferred language.',
      icon: <Mail className="w-6 h-6 text-rose-700" />,
      iconBgClass: 'bg-rose-50 border-rose-200',
    },
    ask_anything: {
      id: 'ask_anything',
      title: copy.askAnything,
      description: 'Speak in Hindi, Hinglish or any Indian language.',
      icon: <Sparkles className="w-6 h-6 text-sky-700" />,
      iconBgClass: 'bg-sky-50 border-sky-200',
    },
    updates: {
      id: 'updates',
      title: copy.importantUpdates,
      description: 'Urgent and important alerts for today.',
      icon: <AlertCircle className="w-6 h-6 text-amber-800" />,
      iconBgClass: 'bg-amber-50 border-amber-200',
    },
    deadlines: {
      id: 'deadlines',
      title: copy.deadlines,
      description: 'Track electricity bills, hospital visits, and government due dates.',
      icon: <CalendarClock className="w-6 h-6 text-rose-700" />,
      iconBgClass: 'bg-rose-50 border-rose-200',
    },
    money_summary: {
      id: 'money_summary',
      title: copy.moneySummary,
      description: 'Money received, spent, and payment notification tracking.',
      icon: <IndianRupee className="w-6 h-6 text-emerald-700" />,
      iconBgClass: 'bg-emerald-50 border-emerald-200',
    },
    custom_space: {
      id: 'custom_space',
      title: copy.customSpace,
      description: 'Create or manage your own personalized information tracker.',
      icon: <Plus className="w-6 h-6 text-teal-700" />,
      iconBgClass: 'bg-teal-50 border-teal-200',
    },
    newsletter_reader: {
      id: 'newsletter_reader',
      title: 'Newsletter Padhein',
      description: 'Read and listen to your subscribed newsletters in one place.',
      icon: <Newspaper className="w-6 h-6 text-amber-800" />,
      iconBgClass: 'bg-amber-50 border-amber-200',
    },
    offerbox: {
      id: 'offerbox',
      title: 'OfferBox',
      description: 'Discover discounts, coupons and deals from subscribed stores.',
      icon: <Tag className="w-6 h-6 text-rose-700" />,
      iconBgClass: 'bg-rose-50 border-rose-200',
    },
    saved_messages: {
      id: 'saved_messages',
      title: 'Saved Messages',
      description: 'Your important messages, always within reach.',
      icon: <Bookmark className="w-6 h-6 text-amber-700" />,
      iconBgClass: 'bg-amber-50 border-amber-200',
    },
    spam_messages: {
      id: 'spam_messages',
      title: 'Spam Messages',
      description: 'Unwanted and suspicious messages collected in one place.',
      icon: <ShieldAlert className="w-6 h-6 text-rose-700" />,
      iconBgClass: 'bg-rose-50 border-rose-200',
    },
    message_watch: {
      id: 'message_watch',
      title: copy.messageWatch,
      description: 'Get instant alerts when an expected important message arrives.',
      icon: <Bell className="w-6 h-6 text-indigo-700" />,
      iconBgClass: 'bg-indigo-50 border-indigo-200',
    },
    family_connect: {
      id: 'family_connect',
      title: 'Family Connect',
      description: 'Help your loved ones understand important messages from afar.',
      icon: <Users className="w-6 h-6 text-slate-700" />,
      iconBgClass: 'bg-slate-100 border-slate-200',
    },
    khaas_pal: {
      id: 'khaas_pal',
      title: 'Khaas Pal',
      description: 'Har khaas mauke ko banayein yaadgaar · Interactive digital invitations.',
      icon: <PartyPopper className="w-6 h-6 text-purple-700" />,
      iconBgClass: 'bg-purple-50 border-purple-200',
    },
    maps_explorer: {
      id: 'maps_explorer',
      title: 'Google Maps · Places & Directions',
      description: 'Search places, discover nearby essentials, and get directions for events & trips.',
      icon: <Compass className="w-6 h-6 text-teal-700" />,
      iconBgClass: 'bg-teal-50 border-teal-200',
    },
    my_activities: {
      id: 'my_activities',
      title: 'My Activities',
      description: 'Organise laundry, repairs, medical visits, vehicle servicing, parcels & daily tasks.',
      icon: <ClipboardList className="w-6 h-6 text-sky-700" />,
      iconBgClass: 'bg-sky-50 border-sky-200',
    },
  };

  const hiddenItems: HiddenFeatureMeta[] = hiddenFeatureIds
    .map((id): HiddenFeatureMeta | null => {
      if (builtInCatalog[id]) {
        return builtInCatalog[id];
      }
      if (id.startsWith('custom:')) {
        const trackerId = id.slice('custom:'.length);
        const tracker = customTrackers.find((t) => t.id === trackerId);
        if (!tracker) return null;
        return {
          id,
          title: tracker.name,
          description: 'Custom section from Apna Section Banaye · All saved data is intact.',
          icon: <BookmarkCheck className="w-6 h-6 text-teal-700" />,
          iconBgClass: 'bg-teal-50 border-teal-200',
          isCustom: true,
        };
      }
      return null;
    })
    .filter((item): item is HiddenFeatureMeta => item !== null);

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
            <EyeOff className="w-5 h-5 text-slate-700" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Hidden Features
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-0.5">
              Manage the features you have hidden from your homepage.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReturnHome}
          className="min-h-[44px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-bold inline-flex items-center gap-2 transition-colors"
        >
          <Home className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
      </section>

      {/* Hidden Feature Cards */}
      {hiddenItems.length === 0 ? (
        <section className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center mx-auto">
            <Eye className="w-6 h-6 text-teal-700" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            No hidden features right now
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Tap the small eye-off icon on any card on the VaaniSetu homepage if you want to hide features you do not use regularly.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onReturnHome}
              className="min-h-[44px] px-5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors"
            >
              Go to Homepage
            </button>
          </div>
        </section>
      ) : (
        <section aria-label="Hidden features list" className="space-y-3">
          {hiddenItems.map((item) => (
            <div
              key={item.id}
              className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 flex items-center justify-between gap-4"
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div
                  className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${item.iconBgClass}`}
                >
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                      {item.title}
                    </h3>
                    {item.isCustom && (
                      <span className="text-xs font-semibold text-teal-800">
                        · Custom Section
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mt-0.5">{item.description}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onUnhideFeature(item.id)}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Eye className="w-4 h-4" />
                <span>Unhide</span>
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Dashboard Layout Arrangement Reset */}
      {onRequestResetDashboardLayout && (
        <section className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5 text-amber-800" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                Dashboard Arrangement
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                {isCustomDashboardOrder
                  ? 'You are using a custom homepage arrangement. Restore the default order anytime.'
                  : 'Your homepage sections are currently in the default arrangement.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRequestResetDashboardLayout}
            data-testid="hidden-reset-dashboard-layout"
            className="min-h-[44px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Dashboard Layout</span>
          </button>
        </section>
      )}
    </div>
  );
};
