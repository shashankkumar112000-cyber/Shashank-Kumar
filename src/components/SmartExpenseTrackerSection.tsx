import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  Check,
  Edit3,
  FlaskConical,
  IndianRupee,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  DetectedNotificationTransaction,
  PaymentAppId,
  SmartExpenseTrackingState,
  SpendingCategory,
} from '../types/vaani';
import {
  SUPPORTED_PAYMENT_APPS,
  type AndroidNotificationRuntimeStatus,
} from '../services/androidNotificationBridge';
import { PaymentAppIcon } from './PaymentAppIcon';

type AutoTxFilter = 'all' | 'received' | 'spent' | 'today' | 'week' | 'month';

const FILTER_OPTIONS: Array<{ id: AutoTxFilter; label: string }> = [
  { id: 'all', label: 'All Transactions' },
  { id: 'received', label: 'Money Received' },
  { id: 'spent', label: 'Money Sent' },
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
];

const CATEGORIES: SpendingCategory[] = ['Transfers', 'Food', 'Shopping', 'Travel', 'Bills'];

const SAMPLE_TEST_NOTIFICATIONS: Array<{
  label: string;
  appId: PaymentAppId;
  title: string;
  body: string;
}> = [
  {
    label: 'PhonePe Paid ₹250 to Rahul',
    appId: 'phonepe',
    title: 'PhonePe Payment',
    body: 'You paid ₹250 to Rahul using PhonePe. UPI Ref 6319482011.',
  },
  {
    label: 'GPay Received ₹1,500 from Amit',
    appId: 'gpay',
    title: 'Google Pay',
    body: 'You received ₹1,500 from Amit.',
  },
  {
    label: 'Paytm Grocery Store ₹350',
    appId: 'paytm',
    title: 'Paytm UPI',
    body: 'Paid ₹350 to Grocery Store via Paytm for groceries.',
  },
  {
    label: 'Ambiguous Alert (Needs Confirmation)',
    appId: 'other',
    title: 'UPI Alert',
    body: '₹499 transaction completed on UPI.',
  },
];

interface SmartExpenseTrackerSectionProps {
  state: SmartExpenseTrackingState;
  runtimeStatus: AndroidNotificationRuntimeStatus;
  onOpenConnectModal: () => void;
  onTogglePause: () => void;
  onUpdateTransaction: (tx: DetectedNotificationTransaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onClearAllTransactions: () => void;
  onRunSampleNotification: (payload: {
    appId: PaymentAppId;
    title: string;
    body: string;
  }) => { added: boolean; reason?: string };
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const SmartExpenseTrackerSection: React.FC<SmartExpenseTrackerSectionProps> = ({
  state,
  runtimeStatus,
  onOpenConnectModal,
  onTogglePause,
  onUpdateTransaction,
  onDeleteTransaction,
  onClearAllTransactions,
  onRunSampleNotification,
}) => {
  const [activeFilter, setActiveFilter] = useState<AutoTxFilter>('all');
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState<string>('');
  const [editDirection, setEditDirection] = useState<'received' | 'spent' | 'unknown'>('spent');
  const [editCounterparty, setEditCounterparty] = useState<string>('');
  const [editCategory, setEditCategory] = useState<SpendingCategory>('Transfers');

  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [showSampleTester, setShowSampleTester] = useState(false);
  const [customNotifApp, setCustomNotifApp] = useState<PaymentAppId>('phonepe');
  const [customNotifText, setCustomNotifText] = useState('');
  const [parserNotice, setParserNotice] = useState<string | null>(null);

  const isSystemGranted = runtimeStatus.permissionStatus === 'granted';
  const enabledAppNames = SUPPORTED_PAYMENT_APPS.filter((a) => state.enabledApps[a.id]).map(
    (a) => a.name
  );
  const activeConnectedCount = isSystemGranted && state.consentAccepted ? enabledAppNames.length : 0;

  const totals = useMemo(() => {
    let totalReceived = 0;
    let totalSpent = 0;
    for (const tx of state.transactions) {
      if (typeof tx.amount !== 'number' || !Number.isFinite(tx.amount)) continue;
      if (tx.direction === 'received') totalReceived += tx.amount;
      if (tx.direction === 'spent') totalSpent += tx.amount;
    }
    return {
      totalReceived,
      totalSpent,
      netBalance: totalReceived - totalSpent,
    };
  }, [state.transactions]);

  const filteredTransactions = useMemo(() => {
    const todayIso = getLocalTodayIso();
    const nowMs = Date.now();
    const weekAgoIso = new Date(nowMs - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const currentMonthPrefix = todayIso.slice(0, 7);

    return state.transactions.filter((tx) => {
      if (activeFilter === 'received') return tx.direction === 'received';
      if (activeFilter === 'spent') return tx.direction === 'spent';
      if (activeFilter === 'today') return tx.dateIso === todayIso;
      if (activeFilter === 'week') return tx.dateIso >= weekAgoIso;
      if (activeFilter === 'month') return tx.dateIso.startsWith(currentMonthPrefix);
      return true;
    });
  }, [state.transactions, activeFilter]);

  const startEditing = (tx: DetectedNotificationTransaction) => {
    setEditingTxId(tx.id);
    setEditAmount(tx.amount !== null ? String(tx.amount) : '');
    setEditDirection(tx.direction === 'unknown' ? 'spent' : tx.direction);
    setEditCounterparty(tx.counterparty === 'Needs confirmation' ? '' : tx.counterparty);
    setEditCategory(tx.category);
  };

  const saveEdit = (tx: DetectedNotificationTransaction) => {
    const parsedAmt = Number(editAmount);
    const validAmount = Number.isFinite(parsedAmt) && parsedAmt > 0 ? parsedAmt : tx.amount;
    const cleanParty = editCounterparty.trim() || 'Needs confirmation';

    onUpdateTransaction({
      ...tx,
      amount: validAmount,
      direction: editDirection,
      counterparty: cleanParty,
      category: editCategory,
      needsConfirmation:
        validAmount === null || editDirection === 'unknown' || cleanParty === 'Needs confirmation',
      isUserEdited: true,
    });
    setEditingTxId(null);
  };

  const handleSampleTrigger = (appId: PaymentAppId, title: string, body: string) => {
    const res = onRunSampleNotification({ appId, title, body });
    if (res.added) {
      setParserNotice(null);
    } else if (res.reason) {
      setParserNotice(res.reason);
    }
  };

  return (
    <div className="space-y-5 pt-2">
      {/* 1.2 Connect Payment Notifications Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 text-teal-700" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Connect Payment Notifications
              </h3>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                Automatically organise your incoming and outgoing payments by connecting your payment application notifications.
              </p>
              <p className="text-xs font-semibold mt-2 text-slate-700">
                {state.trackingPaused ? (
                  <span className="text-amber-800">
                    Automatic tracking is paused · No new notifications are recorded
                  </span>
                ) : activeConnectedCount > 0 ? (
                  <span className="text-emerald-800">
                    Android NotificationListenerService active · {activeConnectedCount} payment{' '}
                    {activeConnectedCount === 1 ? 'app' : 'apps'} connected
                  </span>
                ) : runtimeStatus.runtime === 'android_native_bridge' ? (
                  <span className="text-amber-800">
                    Disconnected · Grant Notification Access and connect your payment apps
                  </span>
                ) : (
                  <span className="text-slate-600">
                    Disconnected · Real Android NotificationListenerService requires the VaaniSetu Android app
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenConnectModal}
            className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            Connect Payment Apps
          </button>
        </div>

        {/* Privacy & Tracking Controls */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              Never reads OTPs, UPI PINs, or passwords · You stay in full control
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePause}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                state.trackingPaused
                  ? 'bg-teal-50 border-teal-300 text-teal-900 hover:bg-teal-100'
                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
              }`}
            >
              {state.trackingPaused ? (
                <>
                  <PlayCircle className="w-4 h-4" />
                  <span>Resume Tracking</span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4" />
                  <span>Pause Tracking</span>
                </>
              )}
            </button>

            {state.transactions.length > 0 && !confirmClearAll && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="min-h-[40px] px-3.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Records</span>
              </button>
            )}
          </div>
        </div>

        {confirmClearAll && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-semibold text-rose-950">
              Delete all {state.transactions.length} notification-detected records?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllTransactions();
                  setConfirmClearAll(false);
                }}
                className="min-h-[38px] px-3.5 rounded-xl bg-rose-700 text-white text-xs font-bold"
              >
                Yes, Delete All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="min-h-[38px] px-3.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-semibold"
              >
                Keep
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 1.6 Automatic Transaction Tracking Subsection */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Automatic Transaction Tracking
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Detected from notification · Shows payment alerts captured from connected payment notifications only (not your full bank account balance).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowSampleTester((prev) => !prev)}
            className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <FlaskConical className="w-4 h-4 text-teal-700" />
            <span>{showSampleTester ? 'Hide Parser Test' : 'Test Notification Parser'}</span>
          </button>
        </div>

        {/* Browser/Preview Local Parser Sandbox */}
        {showSampleTester && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div>
              <p className="text-xs font-bold text-slate-900">
                Local Notification Parser Check (Preview Helper)
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Test how VaaniSetu parses payment alerts, avoids duplicates, ignores OTPs, and flags incomplete alerts for confirmation.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {SAMPLE_TEST_NOTIFICATIONS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() =>
                    handleSampleTrigger(sample.appId, sample.title, sample.body)
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-xs font-semibold text-slate-800 transition-colors"
                >
                  + {sample.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <select
                value={customNotifApp}
                onChange={(e) => setCustomNotifApp(e.target.value as PaymentAppId)}
                aria-label="Sample notification payment app"
                className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-900"
              >
                <option value="phonepe">PhonePe</option>
                <option value="gpay">Google Pay</option>
                <option value="paytm">Paytm</option>
                <option value="other">Other UPI App</option>
              </select>
              <input
                type="text"
                value={customNotifText}
                onChange={(e) => setCustomNotifText(e.target.value)}
                placeholder='e.g. You paid ₹250 to Rahul using PhonePe.'
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
              />
              <button
                type="button"
                onClick={() => {
                  if (!customNotifText.trim()) return;
                  handleSampleTrigger(customNotifApp, 'Payment Alert', customNotifText.trim());
                  setCustomNotifText('');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shrink-0"
              >
                Parse Alert
              </button>
            </div>

            {parserNotice && (
              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {parserNotice}
              </p>
            )}
          </div>
        )}

        {/* Three Summary Cards: Total Received, Total Spent, Net Balance */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-900">Total Received</span>
              <ArrowDownLeft className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-900 tabular-nums">
              {formatInr(totals.totalReceived)}
            </p>
            <p className="text-[11px] text-emerald-800 mt-0.5">Detected from notification</p>
          </div>

          <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-rose-900">Total Spent</span>
              <ArrowUpRight className="w-4 h-4 text-rose-700" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-rose-900 tabular-nums">
              {formatInr(totals.totalSpent)}
            </p>
            <p className="text-[11px] text-rose-800 mt-0.5">Detected from notification</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">Net Balance</span>
              <IndianRupee className="w-4 h-4 text-slate-700" />
            </div>
            <p
              className={`mt-1.5 text-2xl font-extrabold tabular-nums ${
                totals.netBalance >= 0 ? 'text-slate-900' : 'text-rose-800'
              }`}
            >
              {totals.netBalance < 0 ? '-' : ''}
              {formatInr(Math.abs(totals.netBalance))}
            </p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Received − Spent (notifications only)
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Notification transaction filters">
          {FILTER_OPTIONS.map((opt) => {
            const active = activeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveFilter(opt.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Transaction History */}
        {filteredTransactions.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
            <p className="text-sm font-bold text-slate-800">
              {state.transactions.length === 0
                ? 'No notification transactions recorded yet'
                : 'No transactions match this filter'}
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              {state.transactions.length === 0
                ? 'Connect Google Pay, PhonePe, or Paytm on Android to record payment notifications automatically, or use Test Notification Parser above.'
                : 'Try switching back to All Transactions to view all recorded notifications.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                    <th className="py-3 px-4">Application</th>
                    <th className="py-3 px-4">Transaction</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredTransactions.map((tx) => {
                    const isEditing = editingTxId === tx.id;
                    return (
                      <React.Fragment key={tx.id}>
                        <tr className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <PaymentAppIcon appId={tx.appId} size="sm" />
                              <span className="font-bold text-slate-900 whitespace-nowrap">
                                {tx.appName}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900">{tx.counterparty}</p>
                            <p className="text-xs text-slate-500">
                              {tx.dateLabel} · {tx.timeLabel} · {tx.category} · {tx.sourceLabel}
                              {tx.referenceId ? ` · Ref ${tx.referenceId}` : ''}
                            </p>
                            {tx.needsConfirmation && (
                              <p className="mt-1 text-xs font-bold text-amber-800 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Needs confirmation — click Edit to verify details</span>
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-extrabold tabular-nums whitespace-nowrap">
                            {tx.amount !== null ? (
                              <span
                                className={
                                  tx.direction === 'received'
                                    ? 'text-emerald-800'
                                    : 'text-slate-900'
                                }
                              >
                                {formatInr(tx.amount)}
                              </span>
                            ) : (
                              <span className="text-amber-800 text-xs">Confirm</span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-bold ${
                                tx.direction === 'received'
                                  ? 'text-emerald-800'
                                  : tx.direction === 'spent'
                                    ? 'text-rose-800'
                                    : 'text-amber-800'
                              }`}
                            >
                              {tx.direction === 'received'
                                ? 'Received'
                                : tx.direction === 'spent'
                                  ? 'Sent'
                                  : 'Confirm'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  isEditing ? setEditingTxId(null) : startEditing(tx)
                                }
                                className="min-h-[36px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>{tx.needsConfirmation ? 'Confirm' : 'Edit'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTransaction(tx.id)}
                                aria-label={`Delete transaction ${tx.counterparty}`}
                                className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-rose-50 text-rose-700 inline-flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isEditing && (
                          <tr className="bg-teal-50/50">
                            <td colSpan={5} className="p-4">
                              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                                <label className="block">
                                  <span className="text-xs font-bold text-slate-700 block mb-1">
                                    Person / Merchant
                                  </span>
                                  <input
                                    type="text"
                                    value={editCounterparty}
                                    onChange={(e) => setEditCounterparty(e.target.value)}
                                    className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-semibold"
                                  />
                                </label>
                                <label className="block">
                                  <span className="text-xs font-bold text-slate-700 block mb-1">
                                    Amount (₹)
                                  </span>
                                  <input
                                    type="number"
                                    min="1"
                                    value={editAmount}
                                    onChange={(e) => setEditAmount(e.target.value)}
                                    className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-semibold tabular-nums"
                                  />
                                </label>
                                <label className="block">
                                  <span className="text-xs font-bold text-slate-700 block mb-1">
                                    Type
                                  </span>
                                  <select
                                    value={editDirection}
                                    onChange={(e) =>
                                      setEditDirection(
                                        e.target.value as 'received' | 'spent' | 'unknown'
                                      )
                                    }
                                    className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-semibold"
                                  >
                                    <option value="spent">Sent (Expense)</option>
                                    <option value="received">Received (Income)</option>
                                  </select>
                                </label>
                                <label className="block">
                                  <span className="text-xs font-bold text-slate-700 block mb-1">
                                    Category
                                  </span>
                                  <select
                                    value={editCategory}
                                    onChange={(e) =>
                                      setEditCategory(e.target.value as SpendingCategory)
                                    }
                                    className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-semibold"
                                  >
                                    {CATEGORIES.map((cat) => (
                                      <option key={cat} value={cat}>
                                        {cat}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>
                              <div className="flex items-center justify-end gap-2 mt-3">
                                <button
                                  type="button"
                                  onClick={() => setEditingTxId(null)}
                                  className="min-h-[38px] px-3.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveEdit(tx)}
                                  className="min-h-[38px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Save Details</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-2.5">
              {filteredTransactions.map((tx) => {
                const isEditing = editingTxId === tx.id;
                return (
                  <div
                    key={tx.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <PaymentAppIcon appId={tx.appId} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-600">
                            {tx.appName} ·{' '}
                            {tx.direction === 'received'
                              ? 'Received'
                              : tx.direction === 'spent'
                                ? 'Sent'
                                : 'Confirm'}
                          </p>
                          <p className="text-base font-bold text-slate-900 truncate">
                            {tx.counterparty}
                          </p>
                          <p className="text-xs text-slate-500">
                            {tx.dateLabel} · {tx.timeLabel} · {tx.sourceLabel}
                          </p>
                        </div>
                      </div>
                      <p
                        className={`text-lg font-extrabold tabular-nums shrink-0 ${
                          tx.direction === 'received' ? 'text-emerald-800' : 'text-slate-900'
                        }`}
                      >
                        {tx.amount !== null ? formatInr(tx.amount) : 'Confirm'}
                      </p>
                    </div>

                    {tx.needsConfirmation && (
                      <p className="text-xs font-bold text-amber-800 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Needs confirmation</span>
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingTxId(null) : startEditing(tx))}
                        className="min-h-[38px] px-3 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800"
                      >
                        {tx.needsConfirmation ? 'Confirm' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx.id)}
                        className="min-h-[38px] px-3 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700"
                      >
                        Delete
                      </button>
                    </div>

                    {isEditing && (
                      <div className="pt-2 border-t border-slate-200 space-y-2">
                        <input
                          type="text"
                          value={editCounterparty}
                          onChange={(e) => setEditCounterparty(e.target.value)}
                          placeholder="Person or merchant name"
                          className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-sm"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            placeholder="Amount"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-sm tabular-nums"
                          />
                          <select
                            value={editDirection}
                            onChange={(e) =>
                              setEditDirection(
                                e.target.value as 'received' | 'spent' | 'unknown'
                              )
                            }
                            className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-sm"
                          >
                            <option value="spent">Sent</option>
                            <option value="received">Received</option>
                          </select>
                        </div>
                        <select
                          value={editCategory}
                          onChange={(e) =>
                            setEditCategory(e.target.value as SpendingCategory)
                          }
                          className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-sm"
                        >
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingTxId(null)}
                            className="min-h-[38px] px-3 rounded-xl bg-white border border-slate-300 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(tx)}
                            className="min-h-[38px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
