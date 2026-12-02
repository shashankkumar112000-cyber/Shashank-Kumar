import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Gift,
  PlusCircle,
  Tag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  LanguageCode,
  PaymentOfferPlatform,
  PaymentOfferRecord,
  PaymentOfferStatus,
  PaymentOfferType,
} from '../types/vaani';
import {
  buildCashbackOffersSpokenSummary,
  buildSingleOfferSpokenText,
  computeOfferStatus,
  formatOfferHeadlineValue,
} from '../services/cashbackOfferParser';
import {
  diffDaysIso,
  formatFinanceDate,
  formatFinanceInr,
  getLocalTodayIso,
} from '../services/autopayRechargeParser';
import { speakText, stopSpeaking } from '../services/voiceService';

interface CashbackOffersDashboardProps {
  offers: PaymentOfferRecord[];
  language: LanguageCode;
  speechRate: number;
  knownMessageIds?: Set<string>;
  onIngestMessageText: (
    rawText: string,
    sender?: string
  ) => Promise<{ detected: boolean; message: string }>;
  onOpenMessage: (messageId: string) => void;
}

type OfferCategoryFilter = 'all' | PaymentOfferType;

const CATEGORY_FILTERS: Array<{ id: OfferCategoryFilter; label: string; labelHi: string }> = [
  { id: 'all', label: 'All Offers', labelHi: 'सभी ऑफर' },
  { id: 'cashback', label: 'Cashback', labelHi: 'कैशबैक' },
  { id: 'discount', label: 'Discounts', labelHi: 'डिस्काउंट' },
  { id: 'reward', label: 'Rewards', labelHi: 'रिवॉर्ड' },
];

const CORE_PLATFORMS: PaymentOfferPlatform[] = [
  'Paytm',
  'PhonePe',
  'Google Pay',
  'Amazon Pay',
];

function getPlatformBadgeMeta(platform: PaymentOfferPlatform): {
  abbr: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
} {
  switch (platform) {
    case 'Paytm':
      return {
        abbr: 'PT',
        bgClass: 'bg-sky-50',
        borderClass: 'border-sky-200',
        textClass: 'text-sky-900',
      };
    case 'PhonePe':
      return {
        abbr: 'Pe',
        bgClass: 'bg-violet-50',
        borderClass: 'border-violet-200',
        textClass: 'text-violet-900',
      };
    case 'Google Pay':
      return {
        abbr: 'GPay',
        bgClass: 'bg-blue-50',
        borderClass: 'border-blue-200',
        textClass: 'text-blue-900',
      };
    case 'Amazon Pay':
      return {
        abbr: 'aPay',
        bgClass: 'bg-amber-50',
        borderClass: 'border-amber-200',
        textClass: 'text-amber-950',
      };
    case 'BHIM':
      return {
        abbr: 'BHIM',
        bgClass: 'bg-orange-50',
        borderClass: 'border-orange-200',
        textClass: 'text-orange-950',
      };
    case 'CRED':
      return {
        abbr: 'CRED',
        bgClass: 'bg-slate-100',
        borderClass: 'border-slate-300',
        textClass: 'text-slate-900',
      };
    case 'MobiKwik':
      return {
        abbr: 'MK',
        bgClass: 'bg-indigo-50',
        borderClass: 'border-indigo-200',
        textClass: 'text-indigo-900',
      };
    default:
      return {
        abbr: 'PAY',
        bgClass: 'bg-slate-100',
        borderClass: 'border-slate-200',
        textClass: 'text-slate-800',
      };
  }
}

function getSafeExternalUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getExpiryStatusBadge(
  offer: PaymentOfferRecord,
  todayIso: string
): {
  status: PaymentOfferStatus;
  label: string;
  badgeClass: string;
} {
  const status = computeOfferStatus(offer.expiryDate, todayIso);
  if (status === 'expiring_soon' && offer.expiryDate) {
    const daysLeft = diffDaysIso(offer.expiryDate, todayIso);
    return {
      status,
      label:
        daysLeft <= 0
          ? 'Expires Today'
          : `Expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`,
      badgeClass: 'bg-orange-100 text-orange-950 border border-orange-300',
    };
  }
  if (status === 'active') {
    return {
      status,
      label: 'Active Offer',
      badgeClass: 'bg-emerald-50 text-emerald-900 border border-emerald-200',
    };
  }
  if (status === 'expired') {
    return {
      status,
      label: 'Expired Offer',
      badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
    };
  }
  return {
    status: 'unknown_expiry',
    label: 'Active · No Expiry Date',
    badgeClass: 'bg-sky-50 text-sky-900 border border-sky-200',
  };
}

export const CashbackOffersDashboard: React.FC<CashbackOffersDashboardProps> = ({
  offers,
  language,
  speechRate,
  knownMessageIds,
  onIngestMessageText,
  onOpenMessage,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<OfferCategoryFilter>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | PaymentOfferPlatform>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'expiring_soon' | 'expired'>('all');
  const [speakingSummary, setSpeakingSummary] = useState(false);
  const [speakingOfferId, setSpeakingOfferId] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<PaymentOfferRecord | null>(null);

  const [showScanner, setShowScanner] = useState(false);
  const [scanSender, setScanSender] = useState('PhonePe');
  const [scanText, setScanText] = useState('');
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const todayIso = getLocalTodayIso();

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!selectedOffer) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeaking();
        setSpeakingOfferId(null);
        setSelectedOffer(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedOffer]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let expiringSoonCount = 0;
    let expiredCount = 0;
    for (const o of offers) {
      const s = computeOfferStatus(o.expiryDate, todayIso);
      if (s === 'expired') {
        expiredCount += 1;
      } else {
        activeCount += 1;
        if (s === 'expiring_soon') {
          expiringSoonCount += 1;
        }
      }
    }
    return { activeCount, expiringSoonCount, expiredCount };
  }, [offers, todayIso]);

  const availablePlatforms = useMemo(() => {
    const extra = offers
      .map((o) => o.paymentPlatform)
      .filter((p) => !CORE_PLATFORMS.includes(p));
    return Array.from(new Set([...CORE_PLATFORMS, ...extra]));
  }, [offers]);

  const filteredOffers = useMemo(() => {
    return offers.filter((offer) => {
      if (categoryFilter !== 'all' && offer.offerType !== categoryFilter) {
        return false;
      }
      if (platformFilter !== 'all' && offer.paymentPlatform !== platformFilter) {
        return false;
      }
      const s = computeOfferStatus(offer.expiryDate, todayIso);
      if (statusFilter === 'live' && s === 'expired') return false;
      if (statusFilter === 'expiring_soon' && s !== 'expiring_soon') return false;
      if (statusFilter === 'expired' && s !== 'expired') return false;
      return true;
    });
  }, [offers, categoryFilter, platformFilter, statusFilter, todayIso]);

  const expiringHighlight = useMemo(() => {
    return offers.find(
      (o) => computeOfferStatus(o.expiryDate, todayIso) === 'expiring_soon'
    );
  }, [offers, todayIso]);

  const spokenSummary = useMemo(
    () => buildCashbackOffersSpokenSummary({ offers, language, todayIso }),
    [offers, language, todayIso]
  );

  const handleToggleSummarySpeech = () => {
    if (speakingSummary) {
      stopSpeaking();
      setSpeakingSummary(false);
      return;
    }
    setSpeakingOfferId(null);
    speakText(
      spokenSummary,
      language,
      speechRate,
      () => setSpeakingSummary(true),
      () => setSpeakingSummary(false)
    );
  };

  const handleToggleSingleOfferSpeech = (offer: PaymentOfferRecord) => {
    if (speakingOfferId === offer.id) {
      stopSpeaking();
      setSpeakingOfferId(null);
      return;
    }
    setSpeakingSummary(false);
    const text = buildSingleOfferSpokenText({ offer, language, todayIso });
    speakText(
      text,
      language,
      speechRate,
      () => setSpeakingOfferId(offer.id),
      () => setSpeakingOfferId((cur) => (cur === offer.id ? null : cur))
    );
  };

  const handleScanMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanText.trim() || scanning) return;
    setScanning(true);
    setScanStatus(null);
    try {
      const res = await onIngestMessageText(
        scanText.trim(),
        scanSender.trim() || 'Payment App SMS'
      );
      setScanStatus(res.message);
      if (res.detected) {
        setScanText('');
      }
    } finally {
      setScanning(false);
    }
  };

  const selectedOfferSafeLink = selectedOffer
    ? getSafeExternalUrl(selectedOffer.offerLink)
    : null;
  const selectedOfferCanOpenMessage = Boolean(
    selectedOffer?.sourceMessageId && knownMessageIds?.has(selectedOffer.sourceMessageId)
  );

  return (
    <div className="space-y-5" data-testid="cashback-offers-dashboard">
      {/* Voice-Friendly Cashback & Offers Summary Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-amber-50/90 border border-amber-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-orange-950">
              Cashback &amp; Offers · Payment App Rewards &amp; Discounts
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
              {language === 'hi'
                ? 'आपके कैशबैक और पेमेंट ऐप ऑफर'
                : language === 'en'
                  ? 'Your Payment App Cashback & Offers'
                  : 'Aapke Cashback aur Payment App Offers'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleToggleSummarySpeech}
            className="min-h-[48px] px-5 rounded-2xl bg-orange-800 hover:bg-orange-900 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            {speakingSummary ? (
              <>
                <VolumeX className="w-5 h-5" />
                <span>Stop Voice</span>
              </>
            ) : (
              <>
                <Volume2 className="w-5 h-5" />
                <span>Sunein · Hear Offers</span>
              </>
            )}
          </button>
        </div>

        <p className="text-base font-medium text-slate-900 leading-relaxed">
          {spokenSummary}
        </p>

        {/* Status Summary Chips */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setStatusFilter((cur) => (cur === 'live' ? 'all' : 'live'))}
            className={`p-3 rounded-2xl border text-left transition-colors ${
              statusFilter === 'live'
                ? 'bg-emerald-50 border-emerald-600'
                : 'bg-white border-amber-200 hover:bg-emerald-50/40'
            }`}
          >
            <span className="text-xs font-bold text-slate-600 block">Active Offers</span>
            <span className="text-xl font-extrabold text-emerald-800 tabular-nums">
              {stats.activeCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((cur) =>
                cur === 'expiring_soon' ? 'all' : 'expiring_soon'
              )
            }
            className={`p-3 rounded-2xl border text-left transition-colors ${
              statusFilter === 'expiring_soon'
                ? 'bg-orange-100 border-orange-700'
                : 'bg-white border-amber-200 hover:bg-orange-50'
            }`}
          >
            <span className="text-xs font-bold text-slate-600 block">Expiring Soon</span>
            <span className="text-xl font-extrabold text-orange-900 tabular-nums">
              {stats.expiringSoonCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((cur) => (cur === 'expired' ? 'all' : 'expired'))
            }
            className={`p-3 rounded-2xl border text-left transition-colors ${
              statusFilter === 'expired'
                ? 'bg-slate-200 border-slate-700'
                : 'bg-white border-amber-200 hover:bg-slate-50'
            }`}
          >
            <span className="text-xs font-bold text-slate-600 block">Expired</span>
            <span className="text-xl font-extrabold text-slate-700 tabular-nums">
              {stats.expiredCount}
            </span>
          </button>
        </div>

        {/* Highlight Banner for Expiring Soon Offer */}
        {expiringHighlight && expiringHighlight.expiryDate && (
          <div className="p-3.5 rounded-2xl bg-white border border-orange-300 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-5 h-5 text-orange-700 shrink-0 mt-0.5" />
              <p className="text-sm font-bold text-slate-900">
                {(() => {
                  const d = diffDaysIso(expiringHighlight.expiryDate!, todayIso);
                  const headline = formatOfferHeadlineValue(expiringHighlight);
                  const merch = expiringHighlight.merchantName
                    ? ` ${expiringHighlight.merchantName}`
                    : '';
                  return `Your ${headline.replace(/\s+(Cashback|Instant Discount|Discount)$/i, '')} ${expiringHighlight.paymentPlatform}${merch} ${expiringHighlight.offerType} offer expires ${d <= 0 ? 'today' : `in ${d} ${d === 1 ? 'day' : 'days'}`}.`;
                })()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedOffer(expiringHighlight)}
              className="text-xs font-bold text-orange-900 hover:underline shrink-0"
            >
              View Details
            </button>
          </div>
        )}
      </section>

      {/* Filters Section: Offer Category & Payment App */}
      <section className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 space-y-3.5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
              Offer Type
            </span>
            {(categoryFilter !== 'all' ||
              platformFilter !== 'all' ||
              statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('all');
                  setPlatformFilter('all');
                  setStatusFilter('all');
                }}
                className="text-xs font-bold text-orange-900 hover:underline"
              >
                Reset Filters
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_FILTERS.map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                    active
                      ? 'bg-orange-900 text-white'
                      : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-orange-50'
                  }`}
                >
                  {language === 'hi' ? cat.labelHi : cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100">
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wide block">
            Filter by Payment Application
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPlatformFilter('all')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                platformFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              All Apps
            </button>
            {availablePlatforms.map((plat) => {
              const active = platformFilter === plat;
              return (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setPlatformFilter(plat)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {plat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Offer Cards List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <h3 className="text-lg font-extrabold text-slate-900">
            Detected Offers ({filteredOffers.length})
          </h3>
        </div>

        {filteredOffers.length === 0 ? (
          <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-2.5">
            <Gift className="w-8 h-8 text-orange-800 mx-auto" />
            <p className="text-base font-bold text-slate-900">
              {offers.length === 0
                ? 'No Payment App Cashback or Offers Detected Yet'
                : 'No Offers Match These Filters'}
            </p>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {offers.length === 0
                ? 'Promotional cashback, discount, and reward offers from Paytm, PhonePe, Google Pay, Amazon Pay, and other payment apps appear here automatically.'
                : 'Try selecting "All Offers" or "All Apps" to view all available payment offers.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredOffers.map((offer) => {
              const badge = getPlatformBadgeMeta(offer.paymentPlatform);
              const expBadge = getExpiryStatusBadge(offer, todayIso);
              const headlineVal = formatOfferHeadlineValue(offer);
              const isOfferSpeaking = speakingOfferId === offer.id;

              return (
                <article
                  key={offer.id}
                  data-testid={`offer-card-${offer.id}`}
                  className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Top Row: App Logo Badge + Name + Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-2xl border flex items-center justify-center font-extrabold text-xs shrink-0 ${badge.bgClass} ${badge.borderClass} ${badge.textClass}`}
                          aria-hidden="true"
                        >
                          {badge.abbr}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold text-slate-900">
                              {offer.paymentPlatform}
                            </span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-50 text-orange-950 border border-amber-200">
                              {offer.offerTypeLabel}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-600 truncate mt-0.5">
                            {offer.merchantName
                              ? `${offer.merchantName} · ${offer.applicableActivity}`
                              : offer.applicableActivity}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 ${expBadge.badgeClass}`}
                      >
                        {expBadge.label}
                      </span>
                    </div>

                    {/* Headline Benefit Amount */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                      <p className="text-xl font-extrabold text-slate-900 tabular-nums">
                        {headlineVal}
                      </p>
                      <p className="text-sm text-slate-700 mt-1 leading-snug">
                        {offer.offerDescription}
                      </p>
                    </div>

                    {/* Expiry, Conditions & Source */}
                    <div className="space-y-1.5 text-xs text-slate-700">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <CalendarClock className="w-4 h-4 text-slate-500 shrink-0" />
                        <span>
                          {offer.expiryDate
                            ? `Valid Until: ${formatFinanceDate(offer.expiryDate)}`
                            : 'Expiry date not mentioned.'}
                        </span>
                      </div>

                      {(offer.minimumTransactionAmount !== null ||
                        offer.termsAndConditions) && (
                        <div className="flex items-start gap-1.5">
                          <Tag className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">
                            {offer.minimumTransactionAmount !== null
                              ? `Min. transaction: ${formatFinanceInr(offer.minimumTransactionAmount)}`
                              : ''}
                            {offer.minimumTransactionAmount !== null &&
                            offer.termsAndConditions
                              ? ' · '
                              : ''}
                            {offer.termsAndConditions ?? ''}
                          </span>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500">
                        Source: {offer.sourcePlatform}
                        {offer.isDemo ? ' (Demo)' : ''}
                      </p>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleToggleSingleOfferSpeech(offer)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-orange-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
                      aria-label={`Listen to ${offer.paymentPlatform} offer`}
                    >
                      {isOfferSpeaking ? (
                        <>
                          <VolumeX className="w-4 h-4" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedOffer(offer)}
                      className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>View Details</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Collapsible Offer SMS / Email Scanner */}
      <section className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <button
          type="button"
          onClick={() => setShowScanner((s) => !s)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-orange-800" />
            <span className="text-sm font-bold text-slate-900">
              Check / Paste Offer SMS or Email
            </span>
          </div>
          {showScanner ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {showScanner && (
          <form
            onSubmit={handleScanMessage}
            className="space-y-3 pt-2 border-t border-slate-100"
          >
            <label className="block">
              <span className="text-xs font-bold text-slate-600 block mb-1">
                Payment App / Sender
              </span>
              <input
                type="text"
                value={scanSender}
                onChange={(e) => setScanSender(e.target.value)}
                placeholder="e.g. Paytm / PhonePe / Google Pay / Amazon Pay"
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-600 block mb-1">
                Paste Payment App Cashback or Offer Message
              </span>
              <textarea
                rows={3}
                value={scanText}
                onChange={(e) => setScanText(e.target.value)}
                placeholder="e.g. PhonePe Offer: Get Rs.100 cashback when you shop on Myntra via PhonePe UPI. Min order Rs.999. Valid until 02 Dec 2026."
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={scanning || !scanText.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-orange-800 hover:bg-orange-900 disabled:bg-slate-300 text-white text-sm font-bold transition-colors"
              >
                {scanning ? 'Scanning...' : 'Detect & Save Offer'}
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

      {/* Offer Details Modal */}
      {selectedOffer && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Offer Details"
        >
          <div className="w-full max-w-lg bg-white rounded-t-3xl md:rounded-3xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-3 min-w-0">
                {(() => {
                  const badge = getPlatformBadgeMeta(selectedOffer.paymentPlatform);
                  return (
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center font-extrabold text-xs shrink-0 ${badge.bgClass} ${badge.borderClass} ${badge.textClass}`}
                    >
                      {badge.abbr}
                    </div>
                  );
                })()}
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900 truncate">
                    {selectedOffer.paymentPlatform} · {selectedOffer.offerTypeLabel}
                  </h3>
                  <p className="text-xs text-slate-600 truncate">
                    {selectedOffer.merchantName
                      ? `${selectedOffer.merchantName} · ${selectedOffer.applicableActivity}`
                      : selectedOffer.applicableActivity}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setSpeakingOfferId(null);
                  setSelectedOffer(null);
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0"
                aria-label="Close offer details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {formatOfferHeadlineValue(selectedOffer)}
                </p>
                <p className="text-sm font-medium text-slate-800 leading-relaxed">
                  {selectedOffer.offerDescription}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">
                    Payment Application
                  </span>
                  <span className="font-bold text-slate-900">
                    {selectedOffer.paymentPlatform}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">
                    Merchant / Service
                  </span>
                  <span className="font-bold text-slate-900">
                    {selectedOffer.merchantName ?? selectedOffer.applicableActivity}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">
                    Expiry Date
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {selectedOffer.expiryDate
                      ? formatFinanceDate(selectedOffer.expiryDate)
                      : 'Expiry date not mentioned.'}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">
                    Source Reference
                  </span>
                  <span className="font-bold text-slate-900">
                    {selectedOffer.sourcePlatform}
                    {selectedOffer.isDemo ? ' (Demo)' : ''}
                  </span>
                </div>
                {selectedOffer.minimumTransactionAmount !== null && (
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">
                      Minimum Transaction
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatFinanceInr(selectedOffer.minimumTransactionAmount)}
                    </span>
                  </div>
                )}
                {selectedOffer.maximumCashbackLimit !== null && (
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">
                      Maximum Cashback Limit
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatFinanceInr(selectedOffer.maximumCashbackLimit)}
                    </span>
                  </div>
                )}
              </div>

              {selectedOffer.termsAndConditions && (
                <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide block">
                    Terms &amp; Conditions
                  </span>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {selectedOffer.termsAndConditions}
                  </p>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wide block">
                  Original Message Reference
                </span>
                <p className="font-mono-data text-xs text-slate-800 leading-relaxed break-words">
                  {selectedOffer.rawText}
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5 bg-white">
              <button
                type="button"
                onClick={() => handleToggleSingleOfferSpeech(selectedOffer)}
                className="min-h-[46px] px-4 rounded-xl bg-amber-100 hover:bg-amber-200 text-orange-950 font-bold text-sm inline-flex items-center gap-2 transition-colors"
              >
                {speakingOfferId === selectedOffer.id ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Stop Voice</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Listen to Offer Details</span>
                  </>
                )}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {selectedOfferCanOpenMessage && (
                  <button
                    type="button"
                    onClick={() => {
                      const msgId = selectedOffer.sourceMessageId!;
                      setSelectedOffer(null);
                      onOpenMessage(msgId);
                    }}
                    className="min-h-[46px] px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-sm transition-colors"
                  >
                    Open in Messages
                  </button>
                )}

                {selectedOfferSafeLink && (
                  <a
                    href={selectedOfferSafeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[46px] px-4 rounded-xl bg-orange-800 hover:bg-orange-900 text-white font-bold text-sm inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Open Offer Link</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
