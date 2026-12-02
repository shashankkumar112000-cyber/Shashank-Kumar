import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LanguageCode, MobileRechargeRecord } from '../types/vaani';
import {
  buildRechargeSpokenSummary,
  diffDaysIso,
  formatFinanceDate,
  formatFinanceInr,
  getLocalTodayIso,
} from '../services/autopayRechargeParser';
import { speakText, stopSpeaking } from '../services/voiceService';

interface RechargeDashboardProps {
  recharges: MobileRechargeRecord[];
  language: LanguageCode;
  speechRate: number;
  knownMessageIds?: Set<string>;
  onIngestMessageText: (
    rawText: string,
    sender?: string
  ) => Promise<{ detected: boolean; message: string }>;
  onOpenMessage: (messageId: string) => void;
}

export const RechargeDashboard: React.FC<RechargeDashboardProps> = ({
  recharges,
  language,
  speechRate,
  knownMessageIds,
  onIngestMessageText,
  onOpenMessage,
}) => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [scanSender, setScanSender] = useState('Jio');
  const [scanText, setScanText] = useState('');
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const todayIso = getLocalTodayIso();
  const latestRecharge = recharges[0] ?? null;

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const spokenSummary = useMemo(
    () => buildRechargeSpokenSummary({ recharges, language }),
    [recharges, language]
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

  const handleScanMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanText.trim() || scanning) return;
    setScanning(true);
    setScanStatus(null);
    try {
      const res = await onIngestMessageText(scanText.trim(), scanSender.trim() || 'Telecom SMS');
      setScanStatus(res.message);
      if (res.detected) {
        setScanText('');
      }
    } finally {
      setScanning(false);
    }
  };

  const latestRemainingDays =
    latestRecharge?.expiryDate ? diffDaysIso(latestRecharge.expiryDate, todayIso) : null;

  return (
    <div className="space-y-5" data-testid="recharge-dashboard">
      {/* Voice-Friendly Mobile Recharge Summary */}
      <section className="p-5 sm:p-6 rounded-3xl bg-indigo-50/80 border border-indigo-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-indigo-900">
              Mobile Recharge Tracking · Plans & Validity
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
              {language === 'hi'
                ? 'आपके मोबाइल रिचार्ज और वैधता'
                : language === 'en'
                  ? 'Mobile Recharge History & Validity'
                  : 'Aapka Mobile Recharge Hisaab'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleToggleSpeak}
            className="min-h-[48px] px-5 rounded-2xl bg-indigo-900 hover:bg-indigo-950 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            {isSpeaking ? (
              <>
                <VolumeX className="w-5 h-5" />
                <span>Stop Voice</span>
              </>
            ) : (
              <>
                <Volume2 className="w-5 h-5" />
                <span>Sunein · Hear Recharge</span>
              </>
            )}
          </button>
        </div>

        <p className="text-base font-medium text-slate-900 leading-relaxed">
          {spokenSummary}
        </p>
      </section>

      {/* Latest Recharge Highlight Card */}
      {latestRecharge ? (
        <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-900 shrink-0">
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-950">
                    Latest Recharge · {latestRecharge.operator}
                  </span>
                  {latestRemainingDays !== null && (
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-md tabular-nums ${
                        latestRemainingDays < 0
                          ? 'bg-slate-100 text-slate-700'
                          : latestRemainingDays <= 3
                            ? 'bg-amber-100 text-amber-950'
                            : 'bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {latestRemainingDays < 0
                        ? 'Expired'
                        : latestRemainingDays === 0
                          ? 'Expires Today'
                          : `${latestRemainingDays} days remaining`}
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                  {latestRecharge.amount !== null
                    ? formatFinanceInr(latestRecharge.amount)
                    : 'Not available'}{' '}
                  {latestRecharge.mobileNumberMasked
                    ? `· ${latestRecharge.mobileNumberMasked}`
                    : ''}
                </h3>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm">
            <div>
              <span className="text-xs font-semibold text-slate-500 block">
                Recharge Date
              </span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatFinanceDate(latestRecharge.rechargeDate)}
              </span>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500 block">
                Plan Validity
              </span>
              <span className="font-bold text-slate-900 tabular-nums">
                {latestRecharge.validityDays !== null
                  ? `${latestRecharge.validityDays} days`
                  : 'Not available'}
              </span>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500 block">
                Expiry Date
              </span>
              <span className="font-bold text-slate-900 tabular-nums">
                {latestRecharge.expiryDate
                  ? formatFinanceDate(latestRecharge.expiryDate)
                  : 'Expiry date unavailable'}
              </span>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500 block">
                Data Allowance
              </span>
              <span className="font-bold text-slate-900">
                {latestRecharge.dataAllowance ?? 'Not available'}
              </span>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500 block">
                Calling Benefits
              </span>
              <span className="font-bold text-slate-900">
                {latestRecharge.callingBenefits ?? 'Not available'}
              </span>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500 block">
                Mobile Number
              </span>
              <span className="font-mono-data font-bold text-slate-900">
                {latestRecharge.mobileNumberMasked ?? 'Not available'}
              </span>
            </div>
          </div>
        </section>
      ) : (
        <section className="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
          <Smartphone className="w-8 h-8 text-indigo-700 mx-auto" />
          <p className="text-base font-bold text-slate-900">No Mobile Recharges Detected Yet</p>
          <p className="text-sm text-slate-600">
            Prepaid recharge SMS alerts from Jio, Airtel, Vi, BSNL, or your bank will appear here automatically.
          </p>
        </section>
      )}

      {/* Recharge History (Desktop Table + Mobile Cards) */}
      {recharges.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-extrabold text-slate-900 px-1">
            Recharge History ({recharges.length})
          </h3>

          {/* Desktop Table */}
          <div className="hidden md:block rounded-3xl bg-white border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                  <th className="py-3.5 px-4">Operator</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Recharge Date</th>
                  <th className="py-3.5 px-4">Validity & Expiry</th>
                  <th className="py-3.5 px-4">Plan Benefits</th>
                  <th className="py-3.5 px-4">Number</th>
                  <th className="py-3.5 px-4 text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recharges.map((rec) => {
                  const expanded = expandedId === rec.id;
                  return (
                    <React.Fragment key={rec.id}>
                      <tr className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {rec.operator}
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-slate-900 tabular-nums">
                          {rec.amount !== null ? formatFinanceInr(rec.amount) : 'Not available'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 tabular-nums">
                          {formatFinanceDate(rec.rechargeDate)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-800 tabular-nums">
                          <span className="font-semibold block">
                            {rec.validityDays !== null ? `${rec.validityDays} days` : 'Unknown'}
                          </span>
                          <span className="text-xs text-slate-600">
                            {rec.expiryDate
                              ? `Exp: ${formatFinanceDate(rec.expiryDate)}`
                              : 'Expiry date unavailable'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-700">
                          {rec.planDetails ?? 'Not available'}
                        </td>
                        <td className="py-3.5 px-4 font-mono-data text-xs text-slate-700">
                          {rec.mobileNumberMasked ?? '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : rec.id)}
                            className="text-xs font-bold text-indigo-800 hover:underline"
                          >
                            {expanded ? 'Hide SMS' : 'View SMS'}
                          </button>
                        </td>
                      </tr>
                      {expanded && (
                        <tr>
                          <td colSpan={7} className="px-4 pb-4 pt-1 bg-slate-50">
                            <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-2">
                              <p className="font-mono-data text-xs text-slate-800">
                                {rec.rawText}
                              </p>
                              {rec.sourceMessageId &&
                                (!knownMessageIds || knownMessageIds.has(rec.sourceMessageId)) && (
                                <button
                                  type="button"
                                  onClick={() => onOpenMessage(rec.sourceMessageId!)}
                                  className="text-xs font-bold text-indigo-800 hover:underline"
                                >
                                  Open in Messages
                                </button>
                              )}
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

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {recharges.map((rec) => {
              const expanded = expandedId === rec.id;
              return (
                <div
                  key={rec.id}
                  className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-indigo-900">
                        {rec.operator}
                        {rec.mobileNumberMasked ? ` · ${rec.mobileNumberMasked}` : ''}
                      </p>
                      <p className="text-base font-extrabold text-slate-900 tabular-nums">
                        {rec.amount !== null ? formatFinanceInr(rec.amount) : 'Not available'}
                      </p>
                    </div>
                    <div className="text-right text-xs text-slate-600 tabular-nums">
                      <p className="font-semibold text-slate-800">
                        {formatFinanceDate(rec.rechargeDate)}
                      </p>
                      <p>
                        {rec.expiryDate
                          ? `Exp: ${formatFinanceDate(rec.expiryDate)}`
                          : 'Expiry date unavailable'}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700">
                    {rec.validityDays !== null ? `${rec.validityDays} days validity · ` : ''}
                    {rec.planDetails ?? 'Plan details unavailable'}
                  </p>
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : rec.id)}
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
                    {rec.sourceMessageId &&
                      (!knownMessageIds || knownMessageIds.has(rec.sourceMessageId)) && (
                      <button
                        type="button"
                        onClick={() => onOpenMessage(rec.sourceMessageId!)}
                        className="text-xs font-bold text-indigo-800 hover:underline"
                      >
                        Open in Messages
                      </button>
                    )}
                  </div>
                  {expanded && (
                    <p className="p-3 rounded-2xl bg-slate-50 border border-slate-200 font-mono-data text-xs text-slate-800">
                      {rec.rawText}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Optional Incoming Recharge SMS Scanner / Tester */}
      <section className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <button
          type="button"
          onClick={() => setShowScanner((s) => !s)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-indigo-800" />
            <span className="text-sm font-bold text-slate-900">
              Scan or Test Incoming Recharge SMS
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
              <span className="text-xs font-bold text-slate-600 block mb-1">Operator / Sender</span>
              <input
                type="text"
                value={scanSender}
                onChange={(e) => setScanSender(e.target.value)}
                placeholder="e.g. Jio / Airtel / Vi"
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-600 block mb-1">
                Paste Recharge Confirmation SMS
              </span>
              <textarea
                rows={3}
                value={scanText}
                onChange={(e) => setScanText(e.target.value)}
                placeholder="e.g. Jio Recharge of Rs.349 successful for 9876543210 on 29 Nov 2026. Validity 28 days, 2GB/day, Unlimited Calls."
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={scanning || !scanText.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-indigo-900 hover:bg-indigo-950 disabled:bg-slate-300 text-white text-sm font-bold transition-colors"
              >
                {scanning ? 'Scanning...' : 'Detect & Save Recharge'}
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
