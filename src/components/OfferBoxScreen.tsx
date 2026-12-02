import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  Clock,
  EyeOff,
  RotateCcw,
  Tag,
  X,
} from 'lucide-react';
import type {
  GmailConnectionMode,
  OfferBoxItem,
  OfferCategory,
  OfferDateFilter,
} from '../types/vaani';
import { getLocalDateKey, getOffsetDateKey } from '../services/newsletterClient';
import { getOfferExpiryStatus } from '../services/offerExtractor';

interface OfferBoxScreenProps {
  gmailMode: GmailConnectionMode;
  connectedGmailEmails: string[];
  offers: OfferBoxItem[];
  hiddenOfferIds: string[];
  selectedCategory: 'All Offers' | OfferCategory;
  selectedDateFilter: OfferDateFilter;
  onSelectCategory: (category: 'All Offers' | OfferCategory) => void;
  onSelectDateFilter: (filter: OfferDateFilter) => void;
  onOpenOffer: (offerId: string) => void;
  onHideOffer: (offerId: string) => void;
  onRestoreOffer: (offerId: string) => void;
}

const OFFER_CATEGORIES: Array<'All Offers' | OfferCategory> = [
  'All Offers',
  'Fashion & Clothing',
  'E-commerce',
  'Electronics',
  'Food & Restaurants',
  'Grocery & Daily Needs',
  'Travel & Hotels',
  'Local Stores',
  'Other Offers',
];

const DATE_FILTERS: Array<{ id: OfferDateFilter; label: string }> = [
  { id: 'all', label: 'All Dates' },
  { id: 'today', label: "Today's Offers" },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'expiring_soon', label: 'Expiring Soon' },
  { id: 'expired', label: 'Expired Offers' },
];

const OfferBannerImage: React.FC<{ src?: string; alt: string }> = React.memo(({
  src,
  alt,
}) => {
  const [hidden, setHidden] = useState(false);

  if (!src || hidden) {
    return null;
  }

  return (
    <div className="w-full rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setHidden(true)}
        className="w-full h-44 sm:h-48 object-cover"
      />
    </div>
  );
});

export const OfferBoxScreen: React.FC<OfferBoxScreenProps> = React.memo(({
  gmailMode,
  connectedGmailEmails,
  offers,
  hiddenOfferIds,
  selectedCategory,
  selectedDateFilter,
  onSelectCategory,
  onSelectDateFilter,
  onOpenOffer,
  onHideOffer,
  onRestoreOffer,
}) => {
  const [showHiddenOffers, setShowHiddenOffers] = useState(false);
  const { todayKey, yesterdayKey, weekStartKey } = useMemo(
    () => ({
      todayKey: getLocalDateKey(),
      yesterdayKey: getOffsetDateKey(1),
      weekStartKey: getOffsetDateKey(6),
    }),
    []
  );

  const hiddenOfferIdSet = useMemo(() => new Set(hiddenOfferIds), [hiddenOfferIds]);

  const expiryStatusById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getOfferExpiryStatus>>();
    for (const offer of offers) {
      map.set(offer.id, getOfferExpiryStatus(offer));
    }
    return map;
  }, [offers]);

  const visibleOffers = useMemo(
    () => offers.filter((offer) => !hiddenOfferIdSet.has(offer.id)),
    [offers, hiddenOfferIdSet]
  );

  const hiddenOffers = useMemo(
    () =>
      offers
        .filter((offer) => hiddenOfferIdSet.has(offer.id))
        .sort((a, b) => Date.parse(b.receivedAtIso) - Date.parse(a.receivedAtIso)),
    [offers, hiddenOfferIdSet]
  );

  const filteredOffers = useMemo(() => {
    return visibleOffers
      .filter((offer) => {
        if (selectedCategory !== 'All Offers' && offer.category !== selectedCategory) {
          return false;
        }
        const expiryStatus = expiryStatusById.get(offer.id) ?? 'active';
        switch (selectedDateFilter) {
          case 'today':
            return offer.receivedDateKey === todayKey;
          case 'yesterday':
            return offer.receivedDateKey === yesterdayKey;
          case 'this_week':
            return offer.receivedDateKey >= weekStartKey;
          case 'expiring_soon':
            return expiryStatus === 'expiring_soon';
          case 'expired':
            return expiryStatus === 'expired';
          default:
            return true;
        }
      })
      .sort((a, b) => Date.parse(b.receivedAtIso) - Date.parse(a.receivedAtIso));
  }, [
    visibleOffers,
    expiryStatusById,
    selectedCategory,
    selectedDateFilter,
    todayKey,
    yesterdayKey,
    weekStartKey,
  ]);

  const expiringSoonCount = useMemo(
    () =>
      visibleOffers.filter((o) => expiryStatusById.get(o.id) === 'expiring_soon')
        .length,
    [visibleOffers, expiryStatusById]
  );

  const displayedOffers = showHiddenOffers ? hiddenOffers : filteredOffers;

  return (
    <div className="space-y-5">
      {/* Top Heading + Category & Date Filters */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
            <Tag className="w-6 h-6 text-rose-700" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              OfferBox – Your Offers Collection
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Never miss a discount or special offer from your favourite brands and stores.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {gmailMode === 'oauth_live' && connectedGmailEmails.length > 0
                ? `Connected Gmail (${connectedGmailEmails.join(', ')}) + sample promotional offers`
                : 'Preloaded sample promotional messages · Ready for Connected Accounts sync'}
            </p>
          </div>
        </div>

        {/* Horizontally Scrollable Category Filters */}
        <div className="space-y-2 pt-1">
          <p className="text-xs font-semibold text-slate-600">Categories</p>
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Offer categories"
          >
            {OFFER_CATEGORIES.map((category) => {
              const active = !showHiddenOffers && selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setShowHiddenOffers(false);
                    onSelectCategory(category);
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date & Validity Filters */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-600">Date & Validity</p>
            {expiringSoonCount > 0 && (
              <span className="text-xs font-semibold text-amber-800 flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>{expiringSoonCount} expiring soon</span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {DATE_FILTERS.map((df) => {
              const active = !showHiddenOffers && selectedDateFilter === df.id;
              return (
                <button
                  key={df.id}
                  type="button"
                  onClick={() => {
                    setShowHiddenOffers(false);
                    onSelectDateFilter(df.id);
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                  }`}
                >
                  {df.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Offer Collection List */}
      <section aria-label="Offers List" className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              {showHiddenOffers ? 'Hidden Offers' : selectedCategory}
            </h3>
            <span className="text-xs font-semibold text-slate-600 tabular-nums">
              {displayedOffers.length} {displayedOffers.length === 1 ? 'offer' : 'offers'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowHiddenOffers((prev) => !prev)}
            aria-pressed={showHiddenOffers}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showHiddenOffers
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>
              Hidden Offers{hiddenOffers.length > 0 ? ` (${hiddenOffers.length})` : ''}
            </span>
          </button>
        </div>

        {displayedOffers.length === 0 ? (
          <div className="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
            <p className="text-base font-bold text-slate-900">
              {showHiddenOffers
                ? 'No hidden offers right now.'
                : 'No promotional offers found for this filter.'}
            </p>
            <p className="text-sm text-slate-600">
              {showHiddenOffers
                ? 'Tap the × icon on any offer card to move it here anytime.'
                : 'Try selecting All Offers or All Dates to view all available deals.'}
            </p>
            {showHiddenOffers && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowHiddenOffers(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  Back to Offers
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {displayedOffers.map((offer) => {
              const expiryStatus = expiryStatusById.get(offer.id) ?? 'active';
              const isExpiringSoon = expiryStatus === 'expiring_soon';
              const isExpired = expiryStatus === 'expired';

              return (
                <article
                  key={offer.id}
                  className={`p-5 rounded-3xl border space-y-3 transition-colors ${
                    isExpiringSoon
                      ? 'bg-amber-50/40 border-amber-300'
                      : isExpired
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-white border-slate-200'
                  }`}
                >
                  {/* Top row: Brand + Discount Highlight + Hide Cross Icon */}
                  <div className="flex items-start justify-between gap-3">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenOffer(offer.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenOffer(offer.id);
                        }
                      }}
                      className="flex-1 min-w-0 cursor-pointer space-y-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-2xl"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="text-teal-800 font-bold">{offer.brandName}</span>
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
                          <h4 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                            {offer.headline}
                          </h4>
                        </div>

                        <span className="inline-block px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-extrabold whitespace-nowrap shrink-0">
                          {offer.discountLabel}
                        </span>
                      </div>

                      {/* Promotional banner/image if available (clean layout without empty placeholder when absent) */}
                      <OfferBannerImage
                        src={offer.imageUrl}
                        alt={`${offer.brandName} promotional banner`}
                      />

                      <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                        {offer.shortDescription}
                      </p>
                    </div>

                    {!showHiddenOffers && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onHideOffer(offer.id);
                        }}
                        aria-label={`Hide ${offer.brandName} offer`}
                        title="Hide offer"
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-50 hover:bg-slate-200 border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Metadata & View Offer / Restore Action */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
                      <span className="text-slate-600 flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Received {offer.receivedDateLabel}</span>
                      </span>

                      {offer.expiryDateLabel && (
                        <span
                          className={`flex items-center gap-1 tabular-nums ${
                            isExpired
                              ? 'text-slate-500'
                              : isExpiringSoon
                                ? 'text-amber-800 font-bold'
                                : 'text-slate-600'
                          }`}
                        >
                          {isExpiringSoon && (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          )}
                          <span>
                            {isExpired
                              ? `Expired (${offer.expiryDateLabel})`
                              : isExpiringSoon
                                ? `Expiring Soon · ${offer.expiryDateLabel}`
                                : `Valid till ${offer.expiryDateLabel}`}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {showHiddenOffers && (
                        <button
                          type="button"
                          onClick={() => onRestoreOffer(offer.id)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>Restore</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenOffer(offer.id)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <span>View Offer</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
});
