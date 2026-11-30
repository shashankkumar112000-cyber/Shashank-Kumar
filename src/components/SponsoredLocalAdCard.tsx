import React, { useState } from 'react';
import { ArrowRight, MapPin, ShoppingBag } from 'lucide-react';
import type { SponsoredLocalBusiness } from '../types/vaani';

interface SponsoredLocalAdCardProps {
  business: SponsoredLocalBusiness;
  onExplore: (businessId: string) => void;
}

export const SponsoredLocalAdCard: React.FC<SponsoredLocalAdCardProps> = React.memo(({
  business,
  onExplore,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const displayName = `${business.brandName} – ${business.cityLabel.split(',')[0].trim()}`;

  return (
    <section
      aria-label={`${displayName} Sponsored Advertisement`}
      data-testid={`sponsored-local-ad-${business.id}`}
      className="rounded-3xl bg-white border border-amber-200/80 shadow-xs overflow-hidden"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
        {/* Horizontal Text Column */}
        <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="tracking-wider uppercase text-amber-800">
                SPONSORED
              </span>
              <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                <MapPin className="w-3.5 h-3.5 text-teal-700" />
                {business.sponsoredTag}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {business.bannerTitle}
            </h2>

            <p className="text-sm sm:text-base font-bold text-teal-800">
              {business.offerHeadline}
            </p>

            <p className="text-sm text-slate-600 leading-relaxed">
              {business.shortDescription}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => onExplore(business.id)}
              data-testid="vatika-explore-offer-btn"
              className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-teal-800 text-white text-sm font-extrabold tracking-wide inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>{business.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <span className="text-[11px] font-medium text-slate-500">
              Sample local storefront
            </span>
          </div>
        </div>

        {/* Visual Banner Column */}
        <div className="md:col-span-5 bg-amber-50/60 border-t md:border-t-0 md:border-l border-amber-100 flex items-center justify-center p-3 sm:p-4">
          <button
            type="button"
            onClick={() => onExplore(business.id)}
            aria-label={`Explore ${displayName} winter collection`}
            className="w-full aspect-[16/9] md:aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-amber-200/70 block group"
          >
            {imgFailed ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-amber-50 text-amber-900 p-4">
                <ShoppingBag className="w-8 h-8 text-amber-700" />
                <span className="text-sm font-bold">{displayName}</span>
                <span className="text-xs text-amber-800">{business.offerDetail.saleTitle}</span>
              </div>
            ) : (
              <img
                src={business.bannerImageUrl}
                alt={`${displayName} ${business.offerDetail.saleTitle} banner`}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            )}
          </button>
        </div>
      </div>
    </section>
  );
});
