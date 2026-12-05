import React, { useMemo } from 'react';
import {
  AlertCircle,
  Bell,
  Bookmark,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  Clock,
  Compass,
  EyeOff,
  Globe,
  IndianRupee,
  Keyboard,
  Link2,
  Mail,
  MessageSquareText,
  Mic,
  Newspaper,
  Plus,
  ShieldAlert,
  Sparkles,
  Tag,
  BookmarkCheck,
} from 'lucide-react';
import type {
  ActivityRecord,
  ActivityReminderRecord,
  CustomTracker,
  DeadlineTask,
  FinanceReminderRecord,
  GmailConnectionMode,
  KhaasPalInvitation,
  LanguageCode,
  PaymentTransaction,
  SmsConnectionMode,
  VaaniMessage,
} from '../types/vaani';
import { EXAMPLE_PROMPTS, SUPPORTED_LANGUAGES, getUiCopy } from '../data/demoData';
import { VATIKA_SITAMARHI_BUSINESS } from '../data/sponsoredLocalData';
import {
  extractPaymentTransactions,
  filterTransactionsByPeriod,
  summarizeTransactions,
} from '../services/moneyParser';
import { evaluateCustomTracker } from '../services/customTrackerMatcher';
import { SponsoredBrandShowcase } from './SponsoredBrandShowcase';
import { SponsoredLocalAdCard } from './SponsoredLocalAdCard';
import { PinnedHomeMessageCard } from './PinnedHomeMessageCard';
import { FinanceHomeReminderCards } from './FinanceHomeReminderCards';
import { KhaasPalHomeNotificationCard } from './KhaasPalHomeNotificationCard';
import { ActivityHomeReminderCards } from './ActivityHomeReminderCards';
import { getLocalTodayIso } from '../services/autopayRechargeParser';
import { partitionActivitiesByBucket } from '../services/activityEngine';

interface HomeScreenProps {
  language: LanguageCode;
  messages: VaaniMessage[];
  transactions?: PaymentTransaction[];
  savedCount: number;
  spamCount: number;
  deadlines: DeadlineTask[];
  customTrackers: CustomTracker[];
  hiddenFeatureIds: string[];
  watchActiveCount: number;
  watchReceivedCount: number;
  gmailMode: GmailConnectionMode;
  connectedGmailEmails: string[];
  gmailEmailCount?: number;
  gmailUnreadCount?: number;
  smsMode: SmsConnectionMode;
  pinnedMessage?: VaaniMessage;
  financeReminders: FinanceReminderRecord[];
  khaasPalPendingCount?: number;
  khaasPalTotalCount?: number;
  pinnedKhaasPalInvitations?: KhaasPalInvitation[];
  activities?: ActivityRecord[];
  activityReminders?: ActivityReminderRecord[];
  onStartVoice: () => void;
  onStartTyping: () => void;
  onRunExampleQuestion: (question: string) => void;
  onOpenCustomTracker: (trackerId?: string) => void;
  onOpenMessage: (messageId: string) => void;
  onDismissPinnedMessage: () => void;
  onOpenFinanceTab: (tab: 'autopay' | 'recharge') => void;
  onDismissFinanceReminder: (reminder: FinanceReminderRecord) => void;
  onOpenKhaasPalInvitation: (invitationId: string) => void;
  onDismissKhaasPalNotification: (invitationId: string) => void;
  onDismissActivityReminder?: (reminder: ActivityReminderRecord) => void;
  onHideFeature: (featureId: string) => void;
  onOpenSponsoredStore: (brandId: string) => void;
  onNavigate: (
    screen:
      | 'messages'
      | 'gmail'
      | 'saved-messages'
      | 'spam-messages'
      | 'updates'
      | 'deadlines'
      | 'languages'
      | 'accounts'
      | 'money-summary'
      | 'custom-space'
      | 'message-watch'
      | 'family-connect'
      | 'khaas-pal'
      | 'newsletter-reader'
      | 'offerbox'
      | 'maps-explorer'
      | 'my-activities'
  ) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = React.memo(({
  language,
  messages,
  transactions,
  savedCount,
  spamCount,
  deadlines,
  customTrackers,
  hiddenFeatureIds,
  watchActiveCount,
  watchReceivedCount,
  gmailMode,
  connectedGmailEmails,
  gmailEmailCount = 0,
  gmailUnreadCount = 0,
  smsMode,
  pinnedMessage,
  financeReminders,
  khaasPalPendingCount = 0,
  khaasPalTotalCount = 0,
  pinnedKhaasPalInvitations = [],
  activities = [],
  activityReminders = [],
  onStartVoice,
  onStartTyping,
  onRunExampleQuestion,
  onOpenCustomTracker,
  onOpenMessage,
  onDismissPinnedMessage,
  onOpenFinanceTab,
  onDismissFinanceReminder,
  onOpenKhaasPalInvitation,
  onDismissKhaasPalNotification,
  onDismissActivityReminder,
  onHideFeature,
  onOpenSponsoredStore,
  onNavigate,
}) => {
  const copy = useMemo(() => getUiCopy(language), [language]);
  const langMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === language),
    [language]
  );
  const examples = EXAMPLE_PROMPTS[language] ?? EXAMPLE_PROMPTS.hinglish;

  const urgentCount = useMemo(() => {
    let count = 0;
    for (const m of messages) {
      if (m.importance === 'urgent' || m.importance === 'important') {
        count += 1;
      }
    }
    return count;
  }, [messages]);

  const { completedCount, remainingCount, dueTodayCount } = useMemo(() => {
    let completed = 0;
    let remaining = 0;
    let dueToday = 0;
    for (const d of deadlines) {
      if (d.completed) {
        completed += 1;
      } else {
        remaining += 1;
        if (d.dueCategory === 'due_today') {
          dueToday += 1;
        }
      }
    }
    return { completedCount: completed, remainingCount: remaining, dueTodayCount: dueToday };
  }, [deadlines]);

  const allTransactions = useMemo(
    () => transactions ?? extractPaymentTransactions(messages, smsMode),
    [transactions, messages, smsMode]
  );

  const monthlyMoney = useMemo(
    () =>
      summarizeTransactions(
        filterTransactionsByPeriod(allTransactions, 'month', '', '')
      ),
    [allTransactions]
  );

  const activityStats = useMemo(() => {
    const todayIso = getLocalTodayIso();
    const buckets = partitionActivitiesByBucket(activities, todayIso);
    return {
      today: buckets.today.length,
      upcoming: buckets.upcoming.length,
      overdue: buckets.overdue.length,
      completed: buckets.completed.length,
      activeCount: buckets.today.length + buckets.upcoming.length + buckets.overdue.length,
    };
  }, [activities]);

  const hiddenFeatureSet = useMemo(
    () => new Set(hiddenFeatureIds),
    [hiddenFeatureIds]
  );

  const isVisible = (featureId: string) => !hiddenFeatureSet.has(featureId);

  const showMainGrid =
    isVisible('messages') ||
    isVisible('gmail') ||
    isVisible('updates') ||
    isVisible('ask_anything');
  const showAdditionalGrid = isVisible('money_summary') || isVisible('deadlines');
  const showContentGrid = isVisible('newsletter_reader') || isVisible('offerbox');
  const showSavedSpamGrid = isVisible('saved_messages') || isVisible('spam_messages');
  const showWatchFamilyGrid =
    isVisible('message_watch') ||
    isVisible('family_connect') ||
    isVisible('khaas_pal') ||
    isVisible('custom_space');

  const visibleCustomTrackers = useMemo(
    () => customTrackers.filter((t) => !hiddenFeatureSet.has(`custom:${t.id}`)),
    [customTrackers, hiddenFeatureSet]
  );

  const customTrackerEvaluations = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluateCustomTracker>>();
    for (const tracker of visibleCustomTrackers) {
      map.set(
        tracker.id,
        evaluateCustomTracker(tracker, messages, deadlines, allTransactions, language)
      );
    }
    return map;
  }, [visibleCustomTrackers, messages, deadlines, allTransactions, language]);

  const renderHideButton = (featureId: string, label: string) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onHideFeature(featureId);
      }}
      aria-label={`Hide ${label} from homepage`}
      title={`Hide ${label}`}
      className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-200 border border-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors"
    >
      <EyeOff className="w-4 h-4" />
    </button>
  );

  return (
    <div className="space-y-6 min-w-0">
      {/* Demo transparency & quick language bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-slate-200">
        <p className="text-xs sm:text-sm font-medium text-slate-700">
          {connectedGmailEmails.length > 0
            ? `Gmail connected (${connectedGmailEmails.join(', ')})${
                smsMode === 'demo_simulated' ? ' · Demo SMS active' : ''
              }`
            : gmailMode === 'demo_simulated'
              ? copy.demoBanner
              : `No Gmail account connected.${
                  smsMode === 'demo_simulated' ? ' · Demo SMS active' : ''
                }`}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('languages')}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <Globe className="w-4 h-4 text-teal-700" />
          <span>{langMeta?.nativeName.split('·')[0].trim() ?? 'Hinglish'}</span>
          <ChevronRight className="w-4 h-4 text-teal-700" />
        </button>
      </div>

      {/* Prominent Microphone Focal Anchor */}
      <section className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm text-center">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          {copy.greeting}
        </h1>
        <p className="mt-2 text-base text-slate-600 max-w-xl mx-auto">
          {copy.subtitle}
        </p>

        <div className="mt-6 flex flex-col items-center">
          <button
            type="button"
            onClick={onStartVoice}
            className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-teal-700 hover:bg-teal-800 active:scale-95 text-white flex flex-col items-center justify-center shadow-lg shadow-teal-900/15 transition-all"
            aria-label={copy.tapToSpeak}
          >
            <Mic className="w-11 h-11 sm:w-12 sm:h-12" />
            <span className="mt-1 text-xs font-bold tracking-wide">SPEAK</span>
          </button>

          <p className="mt-4 text-lg font-bold text-slate-900">{copy.tapToSpeak}</p>
          <p className="mt-0.5 text-sm text-slate-600">{copy.listeningHint}</p>

          <button
            type="button"
            onClick={onStartTyping}
            className="mt-4 min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Keyboard className="w-4 h-4 text-slate-700" />
            <span>{copy.typeInstead}</span>
          </button>
        </div>

        {/* One-tap working demo examples */}
        <div className="mt-6 pt-5 border-t border-slate-100 text-left">
          <p className="text-xs font-semibold text-slate-600 mb-2.5">{copy.tryAsking}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {examples.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onRunExampleQuestion(q)}
                className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-left text-sm font-semibold text-slate-800 transition-colors"
              >
                “{q}”
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Temporary Important Message Display (sourced from existing Messages) */}
      {pinnedMessage && (
        <PinnedHomeMessageCard
          message={pinnedMessage}
          language={language}
          onOpenMessage={onOpenMessage}
          onDismiss={onDismissPinnedMessage}
        />
      )}

      {/* AutoPay & Mobile Recharge Reminder Cards */}
      <FinanceHomeReminderCards
        reminders={financeReminders}
        language={language}
        onOpenFinanceTab={onOpenFinanceTab}
        onDismiss={onDismissFinanceReminder}
      />

      {/* Interactive Khaas Pal Special Invitation Notifications */}
      <KhaasPalHomeNotificationCard
        invitations={pinnedKhaasPalInvitations}
        onOpenInvitation={onOpenKhaasPalInvitation}
        onDismissNotification={onDismissKhaasPalNotification}
      />

      {/* Timely My Activities Notifications */}
      {onDismissActivityReminder && (
        <ActivityHomeReminderCards
          reminders={activityReminders}
          onOpenActivities={() => onNavigate('my-activities')}
          onDismissReminder={onDismissActivityReminder}
        />
      )}

      {/* Four Main Accessible Cards:
          1. Mere Messages
          2. Gmail (NEW)
          3. Zaroori Updates
          4. Kuch Bhi Poochhein */}
      {showMainGrid && (
        <section aria-label="Main features" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Card 1: Mere Messages */}
          {isVisible('messages') && (
            <div className="relative">
              {renderHideButton('messages', copy.myMessages)}
              <button
                type="button"
                onClick={() => onNavigate('messages')}
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center">
                    <MessageSquareText className="w-6 h-6 text-teal-700" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 pt-1">{copy.myMessages}</h2>
                  <p className="text-sm text-slate-600 tabular-nums">
                    {messages.length} messages · Banking, Bills & Health
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}

          {/* Card 2: Gmail (NEW — in existing position of Kuch Bhi Poochhein) */}
          {isVisible('gmail') && (
            <div className="relative">
              {renderHideButton('gmail', 'Gmail')}
              <button
                type="button"
                onClick={() => onNavigate('gmail')}
                data-testid="home-card-gmail"
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center">
                    <Mail className="w-6 h-6 text-rose-600" />
                  </div>
                  <div className="pt-1">
                    <h2 className="text-lg font-bold text-slate-900">Gmail</h2>
                    {(gmailEmailCount > 0 || connectedGmailEmails.length > 0) && (
                      <p className="text-xs font-semibold text-rose-800 tabular-nums">
                        {gmailEmailCount > 0
                          ? `${gmailEmailCount} emails${gmailUnreadCount > 0 ? ` · ${gmailUnreadCount} unread` : ''}`
                          : `${connectedGmailEmails.length} connected`}
                      </p>
                    )}
                  </div>
                  <p className="text-sm text-slate-600">
                    Manage, save and listen to your emails in your preferred language.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}

          {/* Card 3: Zaroori Updates */}
          {isVisible('updates') && (
            <div className="relative">
              {renderHideButton('updates', copy.importantUpdates)}
              <button
                type="button"
                onClick={() => onNavigate('updates')}
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
                    <AlertCircle className="w-6 h-6 text-amber-800" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 pt-1">
                    {copy.importantUpdates}
                  </h2>
                  <p className="text-sm text-slate-600 tabular-nums">
                    {urgentCount} urgent & important alerts today
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}

          {/* Card 4: Kuch Bhi Poochhein (moved to existing position of Aakhri Tareekh) */}
          {isVisible('ask_anything') && (
            <div className="relative">
              {renderHideButton('ask_anything', copy.askAnything)}
              <button
                type="button"
                onClick={onStartVoice}
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-sky-700" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 pt-1">{copy.askAnything}</h2>
                  <p className="text-sm text-slate-600">
                    Speak in Hindi, Hinglish or any Indian language
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* Fifth & Sixth Feature Cards:
          5. Paisa Ka Hisaab
          6. Aakhri Tareekh (moved to existing position of Apna Section Banayein) */}
      {showAdditionalGrid && (
        <section
          aria-label="Additional features"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {/* Card 5: Paisa Ka Hisaab */}
          {isVisible('money_summary') && (
            <div className="relative">
              {renderHideButton('money_summary', copy.moneySummary)}
              <button
                type="button"
                onClick={() => onNavigate('money-summary')}
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                    <IndianRupee className="w-6 h-6 text-emerald-700" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 pt-1">{copy.moneySummary}</h2>
                  <p className="text-sm text-slate-600 tabular-nums">
                    Received ₹{Math.round(monthlyMoney.totalReceived).toLocaleString('en-IN')} · Spent ₹
                    {Math.round(monthlyMoney.totalSpent).toLocaleString('en-IN')} this month
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}

          {/* Card 6: Aakhri Tareekh */}
          {isVisible('deadlines') && (
            <div className="relative">
              {renderHideButton('deadlines', copy.deadlines)}
              <button
                type="button"
                onClick={() => onNavigate('deadlines')}
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center">
                    <CalendarClock className="w-6 h-6 text-rose-700" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 pt-1">{copy.deadlines}</h2>
                  <p className="text-sm text-slate-600 tabular-nums">
                    {completedCount} completed · {remainingCount} remaining ({dueTodayCount} due today)
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* Sponsored Local Advertisement Card: Vatika – Sitamarhi */}
      <SponsoredLocalAdCard
        business={VATIKA_SITAMARHI_BUSINESS}
        onExplore={onOpenSponsoredStore}
      />

      {/* Newsletter Reader & OfferBox Section */}
      {showContentGrid && (
        <section
          aria-label="Newsletter Reader and OfferBox"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {isVisible('newsletter_reader') && (
            <div className="relative">
              {renderHideButton('newsletter_reader', 'Newsletter Padhein')}
              <button
                type="button"
                onClick={() => onNavigate('newsletter-reader')}
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
                    <Newspaper className="w-6 h-6 text-amber-800" />
                  </div>
                  <div className="pt-1">
                    <h2 className="text-lg font-bold text-slate-900">Newsletter Padhein</h2>
                    <p className="text-xs font-semibold text-slate-500">
                      Your newsletters, organised in one place.
                    </p>
                  </div>
                  <p className="text-sm text-slate-600">
                    Read your favourite newsletters without searching through multiple emails.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}

          {/* OfferBox (Offers Padhein) Card immediately to the right of Newsletter Padhein */}
          {isVisible('offerbox') && (
            <div className="relative">
              {renderHideButton('offerbox', 'OfferBox')}
              <button
                type="button"
                onClick={() => onNavigate('offerbox')}
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center">
                    <Tag className="w-6 h-6 text-rose-700" />
                  </div>
                  <div className="pt-1">
                    <h2 className="text-lg font-bold text-slate-900">OfferBox</h2>
                    <p className="text-xs font-semibold text-slate-500">
                      Offers Padhein · All your favourite offers in one place.
                    </p>
                  </div>
                  <p className="text-sm text-slate-600">
                    Discover discounts, coupons and special deals received from your subscribed brands and stores.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* Saved Messages & Spam Messages Cards */}
      {showSavedSpamGrid && (
        <section
          aria-label="Saved Messages and Spam Messages"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {isVisible('saved_messages') && (
            <div className="relative">
              {renderHideButton('saved_messages', 'Saved Messages')}
              <button
                type="button"
                onClick={() => onNavigate('saved-messages')}
                data-testid="home-card-saved-messages"
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
                    <Bookmark className="w-6 h-6 text-amber-700" />
                  </div>
                  <div className="pt-1">
                    <h2 className="text-lg font-bold text-slate-900">Saved Messages</h2>
                    <p className="text-xs font-semibold text-amber-800 tabular-nums">
                      {savedCount} {savedCount === 1 ? 'message' : 'messages'} saved
                    </p>
                  </div>
                  <p className="text-sm text-slate-600">
                    Your important messages, always within reach.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}

          {isVisible('spam_messages') && (
            <div className="relative">
              {renderHideButton('spam_messages', 'Spam Messages')}
              <button
                type="button"
                onClick={() => onNavigate('spam-messages')}
                data-testid="home-card-spam-messages"
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center">
                    <ShieldAlert className="w-6 h-6 text-rose-700" />
                  </div>
                  <div className="pt-1">
                    <h2 className="text-lg font-bold text-slate-900">Spam Messages</h2>
                    <p className="text-xs font-semibold text-rose-800 tabular-nums">
                      {spamCount} {spamCount === 1 ? 'message' : 'messages'} flagged
                    </p>
                  </div>
                  <p className="text-sm text-slate-600">
                    Unwanted and suspicious messages collected in one place.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* Lower 2x2 Feature Grid:
          Row 1: Intezaar Wale Messages (Left) | Family Connect (Right)
          Row 2: Khaas Pal (Left) | Apna Section Banayein (Right) */}
      {showWatchFamilyGrid && (
        <section
          aria-label="Message Watch, Family Connect, Khaas Pal and Custom Sections"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {isVisible('message_watch') && (
            <div className="relative">
              {renderHideButton('message_watch', copy.messageWatch)}
              <button
                type="button"
                onClick={() => onNavigate('message-watch')}
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="relative w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center">
                    <Bell className="w-6 h-6 text-indigo-700" />
                    <Clock className="w-3.5 h-3.5 text-indigo-700 bg-indigo-50 rounded-full absolute -bottom-0.5 -right-0.5" />
                  </div>
                  <div className="pt-1">
                    <h2 className="text-lg font-bold text-slate-900">{copy.messageWatch}</h2>
                    <p className="text-xs font-semibold text-slate-500">Message Watch</p>
                  </div>
                  <p className="text-sm text-slate-600">
                    Waiting for an important message? VaaniSetu will notify you when it arrives.
                  </p>
                  <p className="text-xs font-semibold text-indigo-800 tabular-nums">
                    {watchActiveCount} {watchActiveCount === 1 ? 'message' : 'messages'} being monitored
                    {watchReceivedCount > 0 ? ` · ${watchReceivedCount} received` : ''}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}

          {/* Family Connect (Right of Intezaar Wale Messages) */}
          {isVisible('family_connect') && (
            <div className="relative">
              {renderHideButton('family_connect', 'Family Connect')}
              <button
                type="button"
                onClick={() => onNavigate('family-connect')}
                className="w-full h-full min-h-[124px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                      <svg
                        viewBox="0 0 28 28"
                        fill="none"
                        className="w-6 h-6 text-slate-700"
                        aria-hidden="true"
                      >
                        <path
                          d="M7 11.5C9.5 7 18.5 7 21 11.5"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeDasharray="2 2"
                        />
                        <circle cx="7" cy="14" r="2.2" stroke="currentColor" strokeWidth="1.75" />
                        <circle cx="21" cy="14" r="2.2" stroke="currentColor" strokeWidth="1.75" />
                        <circle cx="14" cy="11.5" r="2.4" stroke="currentColor" strokeWidth="1.75" />
                        <path
                          d="M3.5 21.5c0-2 1.6-3.2 3.5-3.2 1.2 0 2.2.4 2.8 1.1M24.5 21.5c0-2-1.6-3.2-3.5-3.2-1.2 0-2.2.4-2.8 1.1M9.5 22c0-2.4 2-4 4.5-4s4.5 1.6 4.5 4"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                    <span className="text-[11px] font-bold tracking-wide uppercase text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                      COMING SOON
                    </span>
                  </div>
                  <div className="pt-1">
                    <h2 className="text-lg font-bold text-slate-900">Family Connect</h2>
                    <p className="text-xs font-semibold text-slate-500">
                      Your Family, Connected.
                    </p>
                  </div>
                  <p className="text-sm text-slate-600">
                    Help your loved ones understand important messages, even when you are miles apart.
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}

          {/* Khaas Pal (Placed directly below Intezaar Wale Messages on the Left) */}
          {isVisible('khaas_pal') && (
            <div className="relative">
              {renderHideButton('khaas_pal', 'Khaas Pal')}
              <button
                type="button"
                onClick={() => onNavigate('khaas-pal')}
                data-testid="home-card-khaas-pal"
                className="w-full h-full min-h-[132px] p-5 pr-12 rounded-3xl bg-gradient-to-br from-[#F3ECFF] via-[#FFF4EA] to-[#FFFBEB] hover:from-[#ECE2FF] hover:to-[#FEF3C7] border border-purple-200/80 text-left flex items-start justify-between gap-4 transition-colors shadow-2xs"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-white/90 border border-amber-300/70 flex items-center justify-center shrink-0 shadow-2xs">
                      {/* Custom opening invitation envelope with golden celebration seal */}
                      <svg viewBox="0 0 32 32" fill="none" className="w-7 h-7" aria-hidden="true">
                        <rect x="4" y="9" width="24" height="17" rx="4" fill="#FFF7ED" stroke="#7C3AED" strokeWidth="1.75" />
                        <path d="M5 10.5L16 18.5L27 10.5" stroke="#7C3AED" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                        <circle cx="16" cy="17" r="3.2" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" />
                        <path d="M16 4.5L16.8 6.4L18.8 6.6L17.3 7.9L17.7 9.8L16 8.8L14.3 9.8L14.7 7.9L13.2 6.6L15.2 6.4L16 4.5Z" fill="#F59E0B" />
                      </svg>
                    </div>
                    <span className="text-[11px] font-extrabold tracking-wide uppercase text-amber-900 bg-amber-100/90 border border-amber-300 px-2 py-0.5 rounded-md">
                      NEW EXPERIENCE
                    </span>
                  </div>
                  <div className="pt-1">
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Khaas Pal <span className="text-sm font-bold text-purple-800">· खास पल</span>
                    </h2>
                    <p className="text-xs font-semibold text-purple-900">
                      Har khaas mauke ko banayein yaadgaar.
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-amber-900 tabular-nums">
                    {khaasPalPendingCount > 0
                      ? `${khaasPalPendingCount} interactive ${khaasPalPendingCount === 1 ? 'invitation' : 'invitations'} waiting · ${khaasPalTotalCount} total`
                      : `${khaasPalTotalCount} digital celebration ${khaasPalTotalCount === 1 ? 'experience' : 'experiences'}`}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-purple-500 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}

          {/* Apna Section Banayein (Repositioned to the Right column alongside Khaas Pal) */}
          {isVisible('custom_space') && (
            <div className="relative">
              {renderHideButton('custom_space', copy.customSpace)}
              <button
                type="button"
                onClick={() => onOpenCustomTracker()}
                data-testid="home-card-custom-space"
                className="w-full h-full min-h-[132px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center">
                    <Plus className="w-6 h-6 text-teal-700" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 pt-1">{copy.customSpace}</h2>
                  <p className="text-sm text-slate-600 tabular-nums">
                    {customTrackers.length > 0
                      ? `${customTrackers.length} saved · Create or manage your tracker`
                      : 'Health, business, study ya apni pasand ka tracker banayein'}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* Compact "Something New Is Coming!" Discovery Card alongside Khaas Pal */}
      {isVisible('khaas_pal') && (
        <section aria-label="Discover new VaaniSetu experiences">
          <button
            type="button"
            onClick={() => onNavigate('khaas-pal')}
            data-testid="home-card-something-new"
            className="w-full p-4 sm:px-5 rounded-2xl bg-gradient-to-r from-[#FAF5FF] via-[#FFF4EA] to-[#FFFBEB] hover:from-[#F3ECFF] hover:to-[#FEF3C7] border border-amber-200/80 text-left flex items-center justify-between gap-4 transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white border border-purple-200 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-amber-600" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Something New Is Coming!
                </h3>
                <p className="text-xs sm:text-sm text-slate-600">
                  Discover new ways to connect, celebrate and communicate.
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-purple-600 shrink-0" />
          </button>
        </section>
      )}

      {/* My Activities Card */}
      {isVisible('my_activities') && (
        <section aria-label="My Activities">
          <div className="relative">
            {renderHideButton('my_activities', 'My Activities')}
            <button
              type="button"
              onClick={() => onNavigate('my-activities')}
              data-testid="home-card-my-activities"
              className="w-full p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-center justify-between gap-4 transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                  <ClipboardList className="w-6 h-6 text-sky-700" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                      My Activities
                    </h2>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-sky-900 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md tabular-nums">
                      {activityStats.activeCount} ACTIVE
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-teal-800 tabular-nums">
                    {activityStats.today} today · {activityStats.upcoming} upcoming
                    {activityStats.overdue > 0 ? ` · ${activityStats.overdue} overdue` : ''} · {activityStats.completed} completed
                  </p>
                  <p className="text-sm text-slate-600">
                    Track laundry, repairs, doctor appointments, vehicle servicing, couriers, documents &amp; book returns.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* Sponsored Brand Showcase (monetization block before Connected Accounts & Privacy) */}
      <SponsoredBrandShowcase />

      {/* Google Maps · Places & Directions */}
      {isVisible('maps_explorer') && (
        <section aria-label="Google Maps Places and Directions">
          <div className="relative">
            {renderHideButton('maps_explorer', 'Google Maps · Places & Directions')}
            <button
              type="button"
              onClick={() => onNavigate('maps-explorer')}
              data-testid="home-card-maps-explorer"
              className="w-full p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-center justify-between gap-4 transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
                  <Compass className="w-6 h-6 text-teal-700" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                      Jagah &amp; Raasta · Google Maps
                    </h2>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                      LIVE MAPS
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">
                    Find stations, event venues, local stores, nearby essentials, and step-by-step directions.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* Saved Personalized Trackers on Home (shown when user creates trackers & not hidden) */}
      {visibleCustomTrackers.length > 0 && (
        <section aria-label="My Custom Spaces" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {visibleCustomTrackers.map((tracker) => {
            const evalResult = customTrackerEvaluations.get(tracker.id)!;
            const featureId = `custom:${tracker.id}`;
            return (
              <div key={tracker.id} className="relative">
                {renderHideButton(featureId, tracker.name)}
                <button
                  type="button"
                  onClick={() => onOpenCustomTracker(tracker.id)}
                  className="w-full h-full min-h-[112px] p-5 pr-12 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-start justify-between gap-4 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <BookmarkCheck className="w-5 h-5 text-teal-700 shrink-0" />
                      <h3 className="text-base font-bold text-slate-900 truncate">
                        {tracker.name}
                      </h3>
                    </div>
                    <p className="text-xs font-semibold text-teal-800 tabular-nums">
                      {evalResult.matchedMessages.length} messages ·{' '}
                      {evalResult.matchedDeadlines.filter((d) => !d.completed).length} deadlines ·{' '}
                      {evalResult.matchedTransactions.length} payments
                    </p>
                    <p className="text-sm text-slate-600 line-clamp-2">
                      {evalResult.summaryText}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center mt-4" />
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Connected Accounts Summary Card */}
      <button
        type="button"
        onClick={() => onNavigate('accounts')}
        className="w-full p-5 rounded-3xl bg-white hover:bg-slate-50 border border-slate-200 text-left flex items-center justify-between gap-4 transition-colors"
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
            <Link2 className="w-5 h-5 text-slate-700" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900">
              Connected Accounts & Privacy
            </h3>
            <p className="text-sm text-slate-600 truncate">
              Gmail:{' '}
              {connectedGmailEmails.length > 0
                ? connectedGmailEmails.length === 1
                  ? `Connected (${connectedGmailEmails[0]})`
                  : `${connectedGmailEmails.length} connected (${connectedGmailEmails.join(', ')})`
                : gmailMode === 'demo_simulated'
                  ? 'Demo Simulated'
                  : 'Not Connected'}{' '}
              · Android SMS:{' '}
              {smsMode === 'demo_simulated' ? 'Demo Simulated' : 'Disconnected'}
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
      </button>
    </div>
  );
});
