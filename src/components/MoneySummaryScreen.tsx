import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Car,
  ChevronDown,
  ChevronUp,
  Gift,
  IndianRupee,
  Landmark,
  Receipt,
  Repeat,
  ShoppingBag,
  Smartphone,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AutoPayMandate,
  AutoPayNotificationSettings,
  DetectedNotificationTransaction,
  FinanceReminderRecord,
  LanguageCode,
  MobileRechargeRecord,
  MoneyPeriodFilter,
  MoneyTabFilter,
  PaymentAppId,
  PaymentOfferRecord,
  SmartExpenseTrackingState,
  SmsConnectionMode,
  SpendingCategory,
  VaaniMessage,
} from '../types/vaani';
import {
  buildSpokenMoneySummary,
  extractPaymentTransactions,
  filterTransactionsByPeriod,
  summarizeTransactions,
} from '../services/moneyParser';
import { speakText, stopSpeaking } from '../services/voiceService';
import { getLocalTodayIso } from '../services/autopayRechargeParser';
import type { AndroidNotificationRuntimeStatus } from '../services/androidNotificationBridge';
import { SmartExpenseTrackerSection } from './SmartExpenseTrackerSection';
import { PaymentNotificationsModal } from './PaymentNotificationsModal';
import { AutoPayDashboard } from './AutoPayDashboard';
import { RechargeDashboard } from './RechargeDashboard';
import { CashbackOffersDashboard } from './CashbackOffersDashboard';

interface MoneySummaryScreenProps {
  messages: VaaniMessage[];
  smsMode: SmsConnectionMode;
  language: LanguageCode;
  speechRate: number;
  initialTab?: MoneyTabFilter;
  smartExpenseState: SmartExpenseTrackingState;
  notificationRuntimeStatus: AndroidNotificationRuntimeStatus;
  autoPayMandates: AutoPayMandate[];
  mobileRecharges: MobileRechargeRecord[];
  paymentOffers: PaymentOfferRecord[];
  autoPaySettings: AutoPayNotificationSettings;
  financeReminders: FinanceReminderRecord[];
  onUpdateAutoPaySettings: (next: AutoPayNotificationSettings) => void;
  onIngestFinanceMessage: (
    rawText: string,
    sender?: string
  ) => Promise<{ detected: boolean; message: string }>;
  onTogglePaymentApp: (appId: PaymentAppId) => void;
  onAcceptPaymentConsent: (accepted: boolean) => void;
  onToggleTrackingPause: () => void;
  onOpenAndroidNotificationSettings: () => void;
  onRefreshNotificationPermission: () => void;
  onUpdateNotificationTransaction: (tx: DetectedNotificationTransaction) => void;
  onDeleteNotificationTransaction: (txId: string) => void;
  onClearNotificationTransactions: () => void;
  onRunSampleNotification: (payload: {
    appId: PaymentAppId;
    title: string;
    body: string;
  }) => { added: boolean; reason?: string };
  onOpenMessage: (messageId: string) => void;
  onOpenAccounts: () => void;
}

const PERIOD_OPTIONS: Array<{ id: MoneyPeriodFilter; label: string; labelHi: string }> = [
  { id: 'week', label: 'This Week', labelHi: 'इस हफ्ते' },
  { id: 'month', label: 'This Month', labelHi: 'इस महीने' },
  { id: 'six_months', label: '6 Months', labelHi: '6 महीने' },
  { id: 'year', label: 'This Year', labelHi: 'इस साल' },
  { id: 'custom', label: 'Custom', labelHi: 'तारीख चुनें' },
];

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function getCategoryIcon(category: SpendingCategory) {
  switch (category) {
    case 'Food':
      return <Utensils className="w-5 h-5 text-amber-800" />;
    case 'Shopping':
      return <ShoppingBag className="w-5 h-5 text-sky-700" />;
    case 'Travel':
      return <Car className="w-5 h-5 text-teal-700" />;
    case 'Bills':
      return <Receipt className="w-5 h-5 text-rose-700" />;
    default:
      return <Landmark className="w-5 h-5 text-slate-700" />;
  }
}

export const MoneySummaryScreen: React.FC<MoneySummaryScreenProps> = ({
  messages,
  smsMode,
  language,
  speechRate,
  initialTab,
  smartExpenseState,
  notificationRuntimeStatus,
  autoPayMandates,
  mobileRecharges,
  paymentOffers,
  autoPaySettings,
  financeReminders,
  onUpdateAutoPaySettings,
  onIngestFinanceMessage,
  onTogglePaymentApp,
  onAcceptPaymentConsent,
  onToggleTrackingPause,
  onOpenAndroidNotificationSettings,
  onRefreshNotificationPermission,
  onUpdateNotificationTransaction,
  onDeleteNotificationTransaction,
  onClearNotificationTransactions,
  onRunSampleNotification,
  onOpenMessage,
  onOpenAccounts,
}) => {
  const [activeTab, setActiveTab] = useState<MoneyTabFilter>(initialTab ?? 'month');
  const [customStart, setCustomStart] = useState('2026-11-01');
  const [customEnd, setCustomEnd] = useState(() => getLocalTodayIso());
  const [selectedCategory, setSelectedCategory] = useState<'All' | SpendingCategory>('All');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'received' | 'spent'>('all');
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const period: MoneyPeriodFilter =
    activeTab === 'autopay' ||
    activeTab === 'recharge' ||
    activeTab === 'cashback_offers'
      ? 'month'
      : activeTab;

  const knownMessageIds = useMemo(
    () => new Set(messages.map((m) => m.id)),
    [messages]
  );

  const allTransactions = useMemo(
    () => extractPaymentTransactions(messages, smsMode),
    [messages, smsMode]
  );

  const periodTransactions = useMemo(
    () => filterTransactionsByPeriod(allTransactions, period, customStart, customEnd),
    [allTransactions, period, customStart, customEnd]
  );

  const summary = useMemo(
    () => summarizeTransactions(periodTransactions),
    [periodTransactions]
  );

  const spokenSummary = useMemo(
    () =>
      buildSpokenMoneySummary({
        language,
        period,
        totalReceived: summary.totalReceived,
        totalSpent: summary.totalSpent,
        transactions: periodTransactions,
        repeatedSpending: summary.repeatedSpending,
      }),
    [language, period, summary.totalReceived, summary.totalSpent, periodTransactions, summary.repeatedSpending]
  );

  const displayedTransactions = useMemo(() => {
    return periodTransactions.filter((tx) => {
      if (directionFilter !== 'all' && tx.direction !== directionFilter) return false;
      if (selectedCategory !== 'All' && tx.direction === 'spent' && tx.category !== selectedCategory) {
        return false;
      }
      if (selectedCategory !== 'All' && tx.direction === 'received') {
        return false;
      }
      return true;
    });
  }, [periodTransactions, directionFilter, selectedCategory]);

  const handleToggleHearSummary = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    } else {
      speakText(
        spokenSummary,
        language,
        speechRate,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }
  };

  const paymentModalElement = (
    <PaymentNotificationsModal
      isOpen={isConnectModalOpen}
      runtimeStatus={notificationRuntimeStatus}
      enabledApps={smartExpenseState.enabledApps}
      consentAccepted={smartExpenseState.consentAccepted}
      onAcceptConsent={onAcceptPaymentConsent}
      onToggleApp={onTogglePaymentApp}
      onOpenAndroidSettings={onOpenAndroidNotificationSettings}
      onRefreshPermissionStatus={onRefreshNotificationPermission}
      onClose={() => setIsConnectModalOpen(false)}
    />
  );

  const smartExpenseSectionElement = (
    <SmartExpenseTrackerSection
      state={smartExpenseState}
      runtimeStatus={notificationRuntimeStatus}
      onOpenConnectModal={() => {
        onRefreshNotificationPermission();
        setIsConnectModalOpen(true);
      }}
      onTogglePause={onToggleTrackingPause}
      onUpdateTransaction={onUpdateNotificationTransaction}
      onDeleteTransaction={onDeleteNotificationTransaction}
      onClearAllTransactions={onClearNotificationTransactions}
      onRunSampleNotification={onRunSampleNotification}
    />
  );

  // Highlight friendly sentences requested by user (grounded in filtered transactions)
  const amitReceived = periodTransactions.find(
    (t) => t.direction === 'received' && t.counterparty.toLowerCase().includes('amit')
  );
  const shonuSent = periodTransactions.find(
    (t) => t.direction === 'spent' && t.counterparty.toLowerCase().includes('shonu')
  );

  const tabBarElement = (
    <section aria-label="Paisa Ka Hisaab sections and time filters" className="space-y-3">
      <div className="flex items-center gap-2 overflow-x-auto pb-1" role="tablist">
        {PERIOD_OPTIONS.map((opt) => {
          const active = activeTab === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                stopSpeaking();
                setIsSpeaking(false);
                setActiveTab(opt.id);
              }}
              className={`min-h-[46px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {language === 'hi' ? opt.labelHi : opt.label}
            </button>
          );
        })}

        {/* AutoPay Tab Button: Light sky-blue background, dark blue text, calendar/recurring icon */}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'autopay'}
          data-testid="tab-autopay"
          onClick={() => {
            stopSpeaking();
            setIsSpeaking(false);
            setActiveTab('autopay');
          }}
          className={`min-h-[46px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
            activeTab === 'autopay'
              ? 'bg-sky-200 text-blue-950 border-2 border-sky-700'
              : 'bg-sky-100 hover:bg-sky-200 text-blue-950 border border-sky-200'
          }`}
        >
          <CalendarClock className="w-4 h-4 shrink-0" />
          <span>AutoPay</span>
        </button>

        {/* Recharge Tab Button */}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'recharge'}
          data-testid="tab-recharge"
          onClick={() => {
            stopSpeaking();
            setIsSpeaking(false);
            setActiveTab('recharge');
          }}
          className={`min-h-[46px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
            activeTab === 'recharge'
              ? 'bg-indigo-200 text-indigo-950 border-2 border-indigo-700'
              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border border-indigo-200'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>Recharge</span>
        </button>

        {/* Cashback & Offers Tab Button */}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'cashback_offers'}
          data-testid="tab-cashback-offers"
          onClick={() => {
            stopSpeaking();
            setIsSpeaking(false);
            setActiveTab('cashback_offers');
          }}
          className={`min-h-[46px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
            activeTab === 'cashback_offers'
              ? 'bg-amber-200 text-orange-950 border-2 border-amber-700'
              : 'bg-amber-50 hover:bg-amber-100 text-orange-950 border border-amber-200'
          }`}
        >
          <Gift className="w-4 h-4 shrink-0" />
          <span>Cashback &amp; Offers</span>
        </button>
      </div>

      {activeTab === 'custom' && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-bold text-slate-600 block mb-1">
              From Date
            </span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900 font-mono-data"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-600 block mb-1">
              To Date
            </span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm font-semibold text-slate-900 font-mono-data"
            />
          </label>
        </div>
      )}
    </section>
  );

  if (activeTab === 'autopay') {
    return (
      <div className="space-y-5">
        {tabBarElement}
        <AutoPayDashboard
          mandates={autoPayMandates}
          settings={autoPaySettings}
          activeReminders={financeReminders.filter((r) => r.reminderType === 'autopay')}
          language={language}
          speechRate={speechRate}
          knownMessageIds={knownMessageIds}
          onUpdateSettings={onUpdateAutoPaySettings}
          onIngestMessageText={onIngestFinanceMessage}
          onOpenMessage={onOpenMessage}
        />
      </div>
    );
  }

  if (activeTab === 'recharge') {
    return (
      <div className="space-y-5">
        {tabBarElement}
        <RechargeDashboard
          recharges={mobileRecharges}
          language={language}
          speechRate={speechRate}
          knownMessageIds={knownMessageIds}
          onIngestMessageText={onIngestFinanceMessage}
          onOpenMessage={onOpenMessage}
        />
      </div>
    );
  }

  if (activeTab === 'cashback_offers') {
    return (
      <div className="space-y-5">
        {tabBarElement}
        <CashbackOffersDashboard
          offers={paymentOffers}
          language={language}
          speechRate={speechRate}
          knownMessageIds={knownMessageIds}
          onIngestMessageText={onIngestFinanceMessage}
          onOpenMessage={onOpenMessage}
        />
      </div>
    );
  }

  if (allTransactions.length === 0) {
    return (
      <div className="space-y-5">
        {tabBarElement}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto">
            <IndianRupee className="w-7 h-7 text-slate-600" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">
            No SMS or Email Payment Alerts Found
          </h2>
          <p className="text-base text-slate-600 max-w-md mx-auto">
            Demo SMS is currently disconnected and no Gmail payment alerts are loaded. Connect Demo SMS or Gmail, or connect payment app notifications below.
          </p>
          <button
            type="button"
            onClick={onOpenAccounts}
            className="min-h-[48px] px-6 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm transition-colors"
          >
            Open Connected Accounts
          </button>
        </div>

        {smartExpenseSectionElement}
        {paymentModalElement}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {tabBarElement}

      {/* Voice-Friendly Summary Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-teal-50/80 border border-teal-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-teal-900">
              Paisa Ka Hisaab · Automatic SMS & Email Summary
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
              {language === 'hi'
                ? 'आपके पैसे का आसान हिसाब'
                : language === 'en'
                  ? 'Simple Money Summary'
                  : 'Aapke Paise Ka Aasaan Hisaab'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleToggleHearSummary}
            className="min-h-[48px] px-5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            {isSpeaking ? (
              <>
                <VolumeX className="w-5 h-5" />
                <span>Stop Voice</span>
              </>
            ) : (
              <>
                <Volume2 className="w-5 h-5" />
                <span>Sunein · Hear Summary</span>
              </>
            )}
          </button>
        </div>

        <p className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed">
          {spokenSummary}
        </p>

        {/* Clear plain-language callouts */}
        {(amitReceived || shonuSent) && (
          <div className="pt-2 border-t border-teal-200/70 flex flex-wrap gap-x-5 gap-y-1.5 text-sm font-semibold text-teal-950">
            {amitReceived && (
              <span>
                • You received {formatInr(amitReceived.amount)} from {amitReceived.counterparty}
              </span>
            )}
            {shonuSent && (
              <span>
                • You sent {formatInr(shonuSent.amount)} to Shonu
              </span>
            )}
          </div>
        )}
      </section>

      {/* Money Received & Money Spent Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() =>
            setDirectionFilter((prev) => (prev === 'received' ? 'all' : 'received'))
          }
          className={`p-5 rounded-3xl border text-left transition-colors ${
            directionFilter === 'received'
              ? 'bg-emerald-50 border-emerald-600'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-700">
              {language === 'hi' ? 'कुल पैसे आए' : 'Money Received (Paise Aaye)'}
            </span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <ArrowDownLeft className="w-5 h-5 text-emerald-700" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-800 tabular-nums">
            {formatInr(summary.totalReceived)}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
            {summary.receivedCount} credit alerts · Tap to filter
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setDirectionFilter((prev) => (prev === 'spent' ? 'all' : 'spent'))
          }
          className={`p-5 rounded-3xl border text-left transition-colors ${
            directionFilter === 'spent'
              ? 'bg-rose-50 border-rose-600'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-700">
              {language === 'hi' ? 'कुल पैसे खर्च हुए' : 'Money Spent (Paise Kharch)'}
            </span>
            <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-5 h-5 text-rose-700" />
            </div>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-rose-800 tabular-nums">
            {formatInr(summary.totalSpent)}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
            {summary.spentCount} payment alerts · Tap to filter
          </p>
        </button>
      </section>

      {/* Smart Expense Tracking (Connect Payment Notifications & Automatic Transaction Tracking) */}
      {smartExpenseSectionElement}

      {/* Repeated Spending Insights */}
      {summary.repeatedSpending.length > 0 && (
        <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
          <div className="flex items-center gap-2.5">
            <Repeat className="w-5 h-5 text-amber-800" />
            <h3 className="text-lg font-extrabold text-slate-900">
              Repeated Spending (Baar-Baar Kharch)
            </h3>
          </div>

          <div className="space-y-2.5">
            {summary.repeatedSpending.map((item) => {
              const sentence = `You spent ${formatInr(item.totalAmount)} on ${item.label} in ${item.count} transactions.`;
              return (
                <div
                  key={item.key}
                  className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900">{sentence}</p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5 tabular-nums">
                      Category: {item.category} · {item.count} payments · Total{' '}
                      {formatInr(item.totalAmount)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(sentence, language, speechRate)}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-amber-200 hover:bg-amber-100 text-amber-900 flex items-center justify-center shrink-0"
                    aria-label={`Hear repeated spending for ${item.label}`}
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Spending Breakdown by Category */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-slate-900">
            Spending Breakdown (Kahan Kharch Hua)
          </h3>
          {selectedCategory !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className="text-xs font-bold text-teal-800 hover:underline"
            >
              Show All
            </button>
          )}
        </div>

        {summary.breakdown.length === 0 ? (
          <p className="text-sm text-slate-600">No spending transactions in this period.</p>
        ) : (
          <div className="space-y-3">
            {summary.breakdown.map((item) => {
              const active = selectedCategory === item.category;
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() =>
                    setSelectedCategory((prev) =>
                      prev === item.category ? 'All' : item.category
                    )
                  }
                  className={`w-full p-3.5 rounded-2xl border text-left transition-colors ${
                    active
                      ? 'bg-teal-50 border-teal-600'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        {getCategoryIcon(item.category)}
                      </div>
                      <div>
                        <p className="text-base font-bold text-slate-900">
                          {item.category}
                        </p>
                        <p className="text-xs text-slate-600 tabular-nums">
                          {item.count} transactions · {item.percentage}% of spending
                        </p>
                      </div>
                    </div>
                    <span className="text-lg font-extrabold text-slate-900 tabular-nums shrink-0">
                      {formatInr(item.totalAmount)}
                    </span>
                  </div>

                  {/* Clean horizontal proportion bar */}
                  <div className="mt-2.5 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-700"
                      style={{ width: `${Math.max(item.percentage, 6)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Transaction Details List */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="text-lg font-extrabold text-slate-900">
            Transaction Details ({displayedTransactions.length})
            {selectedCategory !== 'All' ? ` · ${selectedCategory}` : ''}
          </h3>
          {(directionFilter !== 'all' || selectedCategory !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setDirectionFilter('all');
                setSelectedCategory('All');
              }}
              className="text-sm font-bold text-teal-800 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        {displayedTransactions.length === 0 ? (
          <div className="p-6 rounded-3xl bg-white border border-slate-200 text-center text-sm text-slate-600">
            No transactions match this filter.
          </div>
        ) : (
          displayedTransactions.map((tx) => {
            const expanded = expandedTxId === tx.id;
            const spokenLine =
              tx.direction === 'received'
                ? `You received ${formatInr(tx.amount)} from ${tx.counterparty} on ${tx.dateLabel}.`
                : `You paid ${formatInr(tx.amount)} to ${tx.counterparty} for ${tx.purpose} on ${tx.dateLabel}.`;

            return (
              <div
                key={tx.id}
                className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 border ${
                        tx.direction === 'received'
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      {tx.direction === 'received' ? (
                        <ArrowDownLeft className="w-5 h-5 text-emerald-700" />
                      ) : (
                        getCategoryIcon(tx.category)
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600">
                        <span>
                          {tx.direction === 'received' ? 'Received' : tx.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{tx.isDemo ? `${tx.channel} (Demo)` : 'Gmail (Live)'}</span>
                      </div>

                      <h4 className="mt-0.5 text-base sm:text-lg font-bold text-slate-900">
                        {tx.counterparty}
                      </h4>
                      <p className="text-sm text-slate-700">{tx.purpose}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{tx.dateLabel}</p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-1.5">
                    <p
                      className={`text-lg sm:text-xl font-extrabold tabular-nums ${
                        tx.direction === 'received'
                          ? 'text-emerald-800'
                          : 'text-slate-900'
                      }`}
                    >
                      {tx.direction === 'received' ? '+' : '-'}
                      {formatInr(tx.amount)}
                    </p>
                    <button
                      type="button"
                      onClick={() => speakText(spokenLine, language, speechRate)}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 inline-flex items-center justify-center"
                      aria-label={`Hear transaction with ${tx.counterparty}`}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Expandable source SMS verification */}
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedTxId(expanded ? null : tx.id)}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                  >
                    {expanded ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        <span>Hide original SMS</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        <span>View original SMS</span>
                      </>
                    )}
                  </button>

                  {tx.sourceMessageId && (
                    <button
                      type="button"
                      onClick={() => onOpenMessage(tx.sourceMessageId!)}
                      className="text-xs font-bold text-teal-800 hover:underline"
                    >
                      Open in Messages
                    </button>
                  )}
                </div>

                {expanded && (
                  <p className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 font-mono-data text-xs text-slate-800 leading-relaxed">
                    {tx.rawText}
                  </p>
                )}
              </div>
            );
          })
        )}
      </section>

      {paymentModalElement}
    </div>
  );
};
