import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ExternalLink,
  Mail,
  ShieldCheck,
  Store,
  Tag,
} from 'lucide-react';
import type { OfferBoxItem } from '../types/vaani';
import { getOfferExpiryStatus } from '../services/offerExtractor';

interface OfferBoxDetailScreenProps {
  offer: OfferBoxItem;
  onBack: () => void;
}

export const OfferBoxDetailScreen: React.FC<OfferBoxDetailScreenProps> = ({
  offer,
  onBack,
}) => {
  const [imageHidden, setImageHidden] = useState(false);
  const [showSimulatedStore, setShowSimulatedStore] = useState(false);

  const expiryStatus = getOfferExpiryStatus(offer);
  const isExpiringSoon = expiryStatus === 'expiring_soon';
  const isExpired = expiryStatus === 'expired';

  const safeExternalUrl = (() => {
    try {
      const parsed = new URL(offer.officialUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return 'https://www.amazon.in/';
    } catch {
      return 'https://www.amazon.in/';
    }
  })();

  return (
    <div className="space-y-5">
      {/* Top-left Back Button */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-4 py-2 rounded-2xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-900 text-sm font-bold flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to OfferBox</span>
        </button>
      </div>

      {/* Main Offer Details Card */}
      <article className="p-5 sm:p-7 rounded-3xl bg-white border border-slate-200 space-y-5">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600">
              <span className="text-teal-800 font-extrabold">{offer.brandName}</span>
              <span aria-hidden="true">·</span>
              <span>{offer.category}</span>
              <span aria-hidden="true">·</span>
              <span>{offer.sourceChannel}</span>
              {offer.sourceAccountEmail && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-teal-800">
                    Received in: {offer.sourceAccountEmail}
                  </span>
                </>
              )}
            </div>

            <span className="inline-block px-3 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-extrabold">
              {offer.discountLabel}
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
            {offer.headline}
          </h2>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm font-semibold">
            <span className="text-slate-600 flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>
                Received {offer.receivedDateLabel}
                {offer.receivedTimeLabel ? ` · ${offer.receivedTimeLabel}` : ''}
              </span>
            </span>

            {offer.expiryDateLabel && (
              <span
                className={`flex items-center gap-1.5 tabular-nums ${
                  isExpired
                    ? 'text-slate-500'
                    : isExpiringSoon
                      ? 'text-amber-800 font-bold'
                      : 'text-emerald-800'
                }`}
              >
                {isExpiringSoon && (
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                )}
                <span>
                  {isExpired
                    ? `Expired on ${offer.expiryDateLabel}`
                    : isExpiringSoon
                      ? `Expiring Soon · Valid till ${offer.expiryDateLabel}`
                      : `Valid till ${offer.expiryDateLabel}`}
                </span>
              </span>
            )}
          </div>
        </header>

        {/* Promotional Image (when available) */}
        {offer.imageUrl && !imageHidden && (
          <div className="w-full rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden">
            <img
              src={offer.imageUrl}
              alt={`${offer.brandName} promotional banner`}
              referrerPolicy="no-referrer"
              onError={() => setImageHidden(true)}
              className="w-full max-h-72 object-cover"
            />
          </div>
        )}

        {/* Complete Offer Description */}
        <section className="space-y-2">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
            Offer Details
          </h3>
          <p className="text-base text-slate-700 leading-relaxed">
            {offer.fullDescription}
          </p>
        </section>

        {/* Discount / Sample Coupon Note */}
        <section className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Tag className="w-4 h-4 text-rose-700 shrink-0" />
            <span>Discount & Coupon Details</span>
          </div>
          <p className="text-sm text-slate-700">
            {offer.couponNote ||
              `${offer.discountLabel} — Sample demonstration offer extracted from your promotional message.`}
          </p>
        </section>

        {/* Terms & Conditions */}
        {offer.termsAndConditions && (
          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-slate-900">Terms & Conditions</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {offer.termsAndConditions}
            </p>
          </section>
        )}

        {/* Original Message Content */}
        <section className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-teal-700" />
              <span>Original Message Content ({offer.sourceChannel})</span>
            </span>
            <span className="text-xs text-slate-500">Original email/SMS unchanged</span>
          </div>
          <p className="text-sm font-mono text-slate-800 bg-white p-3.5 rounded-xl border border-slate-200 leading-relaxed">
            {offer.originalMessageText}
          </p>
        </section>

        {/* Action Button: Visit Store / View Offer */}
        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowSimulatedStore((v) => !v)}
            className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-2 transition-colors"
          >
            <Store className="w-4 h-4" />
            <span>
              {showSimulatedStore
                ? 'Hide Store Preview'
                : 'Visit Store / View Offer'}
            </span>
          </button>
        </div>

        {/* Simulated Offer Destination Preview */}
        {showSimulatedStore && (
          <section
            aria-label="Simulated Offer Destination"
            className="p-5 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-3"
          >
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-teal-800 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-extrabold text-teal-950">
                  Simulated Offer Preview — {offer.brandName}
                </h4>
                <p className="text-sm text-teal-900 leading-relaxed">
                  This is a safe demonstration destination for{' '}
                  <span className="font-bold">{offer.headline}</span>. No real purchase or
                  discount code redemption happens inside VaaniSetu.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Open Official {offer.brandName} Website</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        )}
      </article>
    </div>
  );
};
