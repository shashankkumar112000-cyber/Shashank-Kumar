import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type {
  AutoPayMandate,
  AutoPayNotificationSettings,
  AutoPayReminderPreset,
  FinanceReminderRecord,
  LanguageCode,
} from '../types/vaani';
import {
  addDaysIso,
  buildAutoPaySpokenSummary,
  formatFinanceDate,
  formatFinanceInr,
} from '../services/autopayRechargeParser';
import { speakText, stopSpeaking } from '../services/voiceService';

interface AutoPayDashboardProps {
  mandates: AutoPayMandate[];
  settings: AutoPayNotificationSettings;
  activeReminders: FinanceReminderRecord[];
  language: LanguageCode;
  speechRate: number;
  knownMessageIds?: Set<string>;
  onUpdateSettings: (next: AutoPayNotificationSettings) => void;
  onIngestMessageText: (
    rawText: string,
    sender?: string
  ) => Promise<{ detected: boolean; message: string }>;
  onOpenMessage: (messageId: string) => void;
}

const PRESET_OPTIONS: Array<{
  id: AutoPayReminderPreset;
  label: string;
  days?: number;
}> = [
  { id: '2', label: '2 Days Before', days: 2 },
  { id: '3', label: '3 Days Before', days: 3 },
  { id: '5', label: '5 Days Before', days: 5 },
  { id: '7', label: '7 Days Before', days: 7 },
  { id: 'custom', label: 'Custom' },
];

function getMandateStatusBadge(mandate: AutoPayMandate): {
  label: string;
  cls: string;
} {
  if (mandate.mandateStatus === 'cancelled' || mandate.paymentStatus === 'cancelled') {
    return {
      label: 'Cancelled',
      cls: 'bg-slate-100 text-slate-700 border-slate-300',
    };
  }
  if (mandate.paymentStatus === 'failed') {
    return {
      label: 'Payment Failed',
      cls: 'bg-rose-50 text-rose-800 border-rose-200',
    };
  }
  if (mandate.paymentStatus === 'upcoming') {
    return {
      label: 'Upcoming Debit',
      cls: 'bg-amber-50 text-amber-900 border-amber-200',
    };
  }
  if (mandate.paymentStatus === 'completed') {
    return {
      label: 'Active · Last Paid',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  if (mandate.mandateStatus === 'paused') {
    return {
      label: 'Paused',
      cls: 'bg-slate-100 text-slate-700 border-slate-300',
    };
  }
  return {
    label: 'Active Mandate',
    cls: 'bg-sky-100 text-sky-950 border-sky-200',
  };
}

export const AutoPayDashboard: React.FC<AutoPayDashboardProps> = ({
  mandates,
  settings,
  activeReminders,
  language,
  speechRate,
  knownMessageIds,
  onUpdateSettings,
  onIngestMessageText,
  onOpenMessage,
}) => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [customDaysInput, setCustomDaysInput] = useState(String(settings.daysBefore));
  const [showCustomInput, setShowCustomInput] = useState(settings.preset === 'custom');
  const [showScanner, setShowScanner] = useState(false);
  const [scanSender, setScanSender] = useState('HDFC Bank');
  const [scanText, setScanText] = useState('');
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const activeMandates = useMemo(
    () =>
      mandates.filter(
        (m) => m.mandateStatus === 'active' || m.mandateStatus === 'paused'
      ),
    [mandates]
  );

  const inactiveMandates = useMemo(
    () =>
      mandates.filter(
        (m) => m.mandateStatus !== 'active' && m.mandateStatus !== 'paused'
      ),
    [mandates]
  );

  const spokenSummary = useMemo(
    () => buildAutoPaySpokenSummary({ mandates, language }),
    [mandates, language]
  );

  const handleToggleSpeak = () => {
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

  const handleSelectPreset = (opt: (typeof PRESET_OPTIONS)[number]) => {
    if (opt.id === 'custom') {
      setShowCustomInput(true);
      const parsed = Math.min(60, Math.max(1, Number(customDaysInput) || settings.daysBefore || 4));
      setCustomDaysInput(String(parsed));
      onUpdateSettings({ preset: 'custom', daysBefore: parsed });
    } else {
      setShowCustomInput(false);
      const days = opt.days ?? 2;
      setCustomDaysInput(String(days));
      onUpdateSettings({ preset: opt.id, daysBefore: days });
    }
  };

  const handleApplyCustomDays = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number.parseInt(customDaysInput, 10);
    const clamped = Number.isFinite(numeric)
      ? Math.min(60, Math.max(1, numeric))
      : 2;
    setCustomDaysInput(String(clamped));
    setShowCustomInput(true);
    onUpdateSettings({ preset: 'custom', daysBefore: clamped });
  };

  const handleScanMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanText.trim() || scanning) return;
    setScanning(true);
    setScanStatus(null);
    try {
      const res = await onIngestMessageText(scanText.trim(), scanSender.trim() || 'Bank SMS');
      setScanStatus(res.message);
      if (res.detected) {
        setScanText('');
      }
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="autopay-dashboard">
      {/* Voice-Friendly AutoPay Summary Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-sky-50/85 border border-sky-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-sky-900">
              AutoPay Management · Recurring Mandates & Subscriptions
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
              {language === 'hi'
                ? 'आपके ऑटो-पे मैंडेट और सब्सक्रिप्शन'
                : language === 'en'
                  ? 'Active AutoPay Subscriptions'
                  : 'Aapke AutoPay Mandates & Subscriptions'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleToggleSpeak}
            className="min-h-[48px] px-5 rounded-2xl bg-sky-900 hover:bg-sky-950 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            {isSpeaking ? (
              <>
                <VolumeX className="w-5 h-5" />
                <span>Stop Voice</span>
              </>
            ) : (
              <>
                <Volume2 className="w-5 h-5" />
                <span>Sunein · Hear AutoPay</span>
              </>
            )}
          </button>
        </div>

        <p className="text-base font-medium text-slate-900 leading-relaxed">
          {spokenSummary}
        </p>

        <div className="pt-2 border-t border-sky-200/80 flex flex-wrap items-center gap-4 text-xs sm:text-sm font-bold text-sky-950 tabular-nums">
          <span>Active AutoPay: {activeMandates.length}</span>
          <span>Upcoming Home Alerts ({settings.daysBefore}d): {activeReminders.length}</span>
          <span>Cancelled / Past: {inactiveMandates.length}</span>
        </div>
      </section>

      {/* AutoPay Notification Preferences */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-3.5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-sky-100 border border-sky-200 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5 text-sky-900" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              AutoPay Notification Preferences
            </h3>
            <p className="text-sm text-slate-600">
              Choose how many days before an automatic payment VaaniSetu should remind you on the Home Screen.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="AutoPay reminder timing">
          {PRESET_OPTIONS.map((opt) => {
            const active = settings.preset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectPreset(opt)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
                  active
                    ? 'bg-sky-200 text-sky-950 border-2 border-sky-700'
                    : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-sky-50'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {showCustomInput && (
          <form onSubmit={handleApplyCustomDays} className="flex flex-wrap items-end gap-3 pt-1">
            <label className="block">
              <span className="text-xs font-bold text-slate-700 block mb-1">
                Custom Days Before Payment (1–60)
              </span>
              <input
                type="number"
                min={1}
                max={60}
                value={customDaysInput}
                onChange={(e) => setCustomDaysInput(e.target.value)}
                className="w-36 min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm font-bold text-slate-900 tabular-nums"
              />
            </label>
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-sky-900 hover:bg-sky-950 text-white text-sm font-bold transition-colors"
            >
              Apply Days
            </button>
          </form>
        )}

        <p className="text-xs font-medium text-slate-600">
          Currently active: Remind me <span className="font-bold text-slate-900">{settings.daysBefore} {settings.daysBefore === 1 ? 'day' : 'days'} before</span> scheduled debit date. Cancelled and already completed payments do not trigger reminders.
        </p>
      </section>

      {/* Active AutoPay Mandates */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-lg font-extrabold text-slate-900">
            Active AutoPay Subscriptions ({activeMandates.length})
          </h3>
        </div>

        {activeMandates.length === 0 ? (
          <div className="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
            <CalendarClock className="w-8 h-8 text-sky-700 mx-auto" />
            <p className="text-base font-bold text-slate-900">No Active AutoPay Mandates</p>
            <p className="text-sm text-slate-600">
              When bank or UPI AutoPay mandate SMS/emails arrive, VaaniSetu extracts and tracks them automatically here.
            </p>
          </div>
        ) : (
          activeMandates.map((mandate) => {
            const badge = getMandateStatusBadge(mandate);
            const expanded = expandedId === mandate.id;
            const reminderDate =
              mandate.nextPaymentDate && mandate.paymentStatus !== 'completed'
                ? addDaysIso(mandate.nextPaymentDate, -settings.daysBefore)
                : null;
            const spokenLine = `${mandate.serviceName} AutoPay, amount ${
              mandate.amount !== null
                ? formatFinanceInr(mandate.amount)
                : mandate.mandateLimit !== null
                  ? `up to ${formatFinanceInr(mandate.mandateLimit)}`
                  : 'not available'
            }, next payment ${formatFinanceDate(mandate.nextPaymentDate)}.`;

            return (
              <article
                key={mandate.id}
                className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {mandate.isDemo ? `${mandate.sourceChannel} (Demo)` : mandate.sourceChannel}
                      </span>
                    </div>
                    <h4 className="text-lg font-extrabold text-slate-900">
                      {mandate.serviceName}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p className="text-xs font-semibold text-slate-500">
                        {mandate.amount !== null ? 'Debit Amount' : 'Mandate Limit'}
                      </p>
                      <p className="text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums">
                        {mandate.amount !== null
                          ? formatFinanceInr(mandate.amount)
                          : mandate.mandateLimit !== null
                            ? `Up to ${formatFinanceInr(mandate.mandateLimit)}`
                            : 'Not available'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(spokenLine, language, speechRate)}
                      className="min-h-[42px] min-w-[42px] rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 flex items-center justify-center border border-sky-200"
                      aria-label={`Hear AutoPay details for ${mandate.serviceName}`}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Structured Mandate Details Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">
                      Next Auto Payment
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatFinanceDate(mandate.nextPaymentDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">
                      Frequency
                    </span>
                    <span className="font-bold text-slate-900">
                      {mandate.paymentFrequency ?? 'Not available'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">
                      Payment Method
                    </span>
                    <span className="font-bold text-slate-900">
                      {mandate.paymentMethod ?? 'Not available'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">
                      Mandate Limit
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {mandate.mandateLimit !== null
                        ? `Up to ${formatFinanceInr(mandate.mandateLimit)}`
                        : 'Not available'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">
                      Activation Date
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatFinanceDate(mandate.activationDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">
                      Reminder Trigger
                    </span>
                    <span className="font-bold text-sky-900 tabular-nums">
                      {reminderDate ? formatFinanceDate(reminderDate) : 'On next cycle'}
                    </span>
                  </div>
                </div>

                {mandate.paymentStatus === 'failed' && (
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs font-semibold text-rose-900">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      Recent AutoPay debit failed. Check balance or payment app before retry.
                    </span>
                  </div>
                )}

                <p className="text-xs text-slate-600">
                  Note: Manage or cancel bank/UPI mandates directly inside your bank or UPI app (GPay, PhonePe, Paytm).
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : mandate.id)}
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

                  {mandate.sourceMessageId &&
                    (!knownMessageIds || knownMessageIds.has(mandate.sourceMessageId)) && (
                    <button
                      type="button"
                      onClick={() => onOpenMessage(mandate.sourceMessageId!)}
                      className="text-xs font-bold text-sky-800 hover:underline"
                    >
                      Open in Messages
                    </button>
                  )}
                </div>

                {expanded && (
                  <p className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 font-mono-data text-xs text-slate-800 leading-relaxed">
                    {mandate.rawText}
                  </p>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Cancelled / Past Mandates */}
      {inactiveMandates.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-extrabold text-slate-800 px-1">
            Cancelled & Inactive Mandates ({inactiveMandates.length})
          </h3>
          {inactiveMandates.map((mandate) => {
            const expanded = expandedId === mandate.id;
            return (
              <div
                key={mandate.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <XCircle className="w-4 h-4 text-slate-500" />
                    <span className="font-bold text-slate-900">{mandate.serviceName}</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-200 text-slate-700">
                      Cancelled · No reminders
                    </span>
                  </div>
                  <span className="text-sm font-bold text-slate-700 tabular-nums">
                    {mandate.amount !== null
                      ? formatFinanceInr(mandate.amount)
                      : mandate.mandateLimit !== null
                        ? `Up to ${formatFinanceInr(mandate.mandateLimit)}`
                        : 'Not available'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : mandate.id)}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900"
                  >
                    {expanded ? 'Hide original SMS' : 'View original SMS'}
                  </button>
                  {mandate.sourceMessageId &&
                    (!knownMessageIds || knownMessageIds.has(mandate.sourceMessageId)) && (
                    <button
                      type="button"
                      onClick={() => onOpenMessage(mandate.sourceMessageId!)}
                      className="text-xs font-bold text-sky-800 hover:underline"
                    >
                      Open in Messages
                    </button>
                  )}
                </div>
                {expanded && (
                  <p className="p-3 rounded-xl bg-white border border-slate-200 font-mono-data text-xs text-slate-700">
                    {mandate.rawText}
                  </p>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Optional Incoming AutoPay SMS Scanner / Tester */}
      <section className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <button
          type="button"
          onClick={() => setShowScanner((s) => !s)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-sky-800" />
            <span className="text-sm font-bold text-slate-900">
              Scan or Test Incoming AutoPay SMS / Alert
            </span>
          </div>
          {showScanner ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {showScanner && (
          <form onSubmit={handleScanMessage} className="space-y-3 pt-2 border-t border-slate-100">
            <label className="block">
              <span className="text-xs font-bold text-slate-600 block mb-1">Sender</span>
              <input
                type="text"
                value={scanSender}
                onChange={(e) => setScanSender(e.target.value)}
                placeholder="e.g. HDFC Bank / SBI UPI"
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-600 block mb-1">
                Paste AutoPay Mandate / Debit / Cancellation SMS
              </span>
              <textarea
                rows={3}
                value={scanText}
                onChange={(e) => setScanText(e.target.value)}
                placeholder="e.g. Upcoming UPI AutoPay: Rs.499 for Spotify India scheduled on 05 Dec 2026 via HDFC Bank UPI."
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={scanning || !scanText.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-sky-900 hover:bg-sky-950 disabled:bg-slate-300 text-white text-sm font-bold transition-colors"
              >
                {scanning ? 'Scanning...' : 'Detect & Save AutoPay'}
              </button>
              {scanStatus && (
                <span className="text-xs font-semibold text-teal-800 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  {scanStatus}
                </span>
              )}
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
