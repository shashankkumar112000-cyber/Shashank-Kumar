import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  Clock,
  Tag,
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
  selectedCategory: 'All Offers' | OfferCategory;
  selectedDateFilter: OfferDateFilter;
  onSelectCategory: (category: 'All Offers' | OfferCategory) => void;
  onSelectDateFilter: (filter: OfferDateFilter) => void;
  onOpenOffer: (offerId: string) => void;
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

const OfferBannerImage: React.FC<{ src?: string; alt: string }> = ({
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
        referrerPolicy="no-referrer"
        onError={() => setHidden(true)}
        className="w-full h-44 sm:h-48 object-cover"
      />
    </div>
  );
};

export const OfferBoxScreen: React.FC<OfferBoxScreenProps> = ({
  gmailMode,
  connectedGmailEmails,
  offers,
  selectedCategory,
  selectedDateFilter,
  onSelectCategory,
  onSelectDateFilter,
  onOpenOffer,
}) => {
  const todayKey = getLocalDateKey();
  const yesterdayKey = getOffsetDateKey(1);
  const weekStartKey = getOffsetDateKey(6);

  const filteredOffers = useMemo(() => {
    return offers
      .filter((offer) => {
        if (selectedCategory !== 'All Offers' && offer.category !== selectedCategory) {
          return false;
        }
        const expiryStatus = getOfferExpiryStatus(offer);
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
    offers,
    selectedCategory,
    selectedDateFilter,
    todayKey,
    yesterdayKey,
    weekStartKey,
  ]);

  const expiringSoonCount = useMemo(
    () => offers.filter((o) => getOfferExpiryStatus(o) === 'expiring_soon').length,
    [offers]
  );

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
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectCategory(category)}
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

        {/* Date & Expiry Filters */}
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
              const active = selectedDateFilter === df.id;
              return (
                <button
                  key={df.id}
                  type="button"
                  onClick={() => onSelectDateFilter(df.id)}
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
        <div className="flex items-center justify-between px-1">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
            {selectedCategory}
          </h3>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {filteredOffers.length} {filteredOffers.length === 1 ? 'offer' : 'offers'}
          </span>
        </div>

        {filteredOffers.length === 0 ? (
          <div className="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
            <p className="text-base font-bold text-slate-900">
              No promotional offers found for this filter.
            </p>
            <p className="text-sm text-slate-600">
              Try selecting All Offers or All Dates to view all available deals.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredOffers.map((offer) => {
              const expiryStatus = getOfferExpiryStatus(offer);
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
                  {/* Top row: Brand + Discount Highlight */}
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
                    className="cursor-pointer space-y-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-2xl"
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

                  {/* Metadata & View Offer Action */}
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

                    <button
                      type="button"
                      onClick={() => onOpenOffer(offer.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <span>View Offer</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
