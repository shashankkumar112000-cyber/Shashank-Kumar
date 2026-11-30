import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, ShoppingBag } from 'lucide-react';
import type { SponsoredCampaign } from '../types/vaani';
import {
  buildPartnerDestinationUrl,
  getActiveSponsoredCampaigns,
  loadSponsoredCampaigns,
} from '../services/sponsoredShowcaseService';

interface SponsoredCardImageProps {
  src?: string;
  alt: string;
  brandName: string;
}

const SponsoredCardImage: React.FC<SponsoredCardImageProps> = React.memo(({
  src,
  alt,
  brandName,
}) => {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className="w-full aspect-[4/3] bg-slate-100 border-b border-slate-200 flex flex-col items-center justify-center gap-1.5 text-slate-500 px-3 text-center"
        aria-label={alt}
      >
        <ShoppingBag className="w-7 h-7 text-slate-400" />
        <span className="text-xs font-semibold text-slate-600">{brandName}</span>
      </div>
    );
  }

  return (
    <div className="w-full aspect-[4/3] bg-slate-100 border-b border-slate-200 overflow-hidden">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
});

export const SponsoredBrandShowcase: React.FC = React.memo(() => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeCampaigns: SponsoredCampaign[] = useMemo(() => {
    const allCampaigns = loadSponsoredCampaigns();
    return getActiveSponsoredCampaigns(allCampaigns);
  }, []);

  if (activeCampaigns.length === 0) {
    return null;
  }

  const handleScroll = (direction: 'left' | 'right') => {
    const container = scrollRef.current;
    if (!container) return;
    const step = Math.max(220, Math.round(container.clientWidth * 0.75));
    container.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  return (
    <section
      aria-label="Sponsored Brand Showcase"
      className="min-w-0 max-w-full p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4"
    >
      {/* Top header row: Heading/subtitle top-left, Sponsored label & scroll controls top-right */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            Discover Something Special
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Offers, products and exciting collections from our partner brands.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 px-2 py-1 rounded-lg bg-slate-100 border border-slate-200">
            Sponsored
          </span>

          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleScroll('left')}
              aria-label="Scroll partner brands left"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll('right')}
              aria-label="Scroll partner brands right"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontally scrollable partner showcase strip */}
      <div
        ref={scrollRef}
        className="flex gap-3.5 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-1"
      >
        {activeCampaigns.map((campaign) => {
          const targetUrl = buildPartnerDestinationUrl(campaign);
          const primaryImage = campaign.productImages[0];

          return (
            <article
              key={campaign.id}
              className="w-[244px] sm:w-[220px] md:w-[206px] shrink-0 snap-start rounded-2xl bg-slate-50 border border-slate-200 overflow-hidden flex flex-col"
            >
              <a
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                aria-label={`${campaign.brandName}: ${campaign.campaignTitle}`}
              >
                <SponsoredCardImage
                  src={primaryImage}
                  alt={`${campaign.brandName} — ${campaign.campaignTitle}`}
                  brandName={campaign.brandName}
                />
              </a>

              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  {/* Brand monogram + name */}
                  <div className="flex items-center gap-2">
                    {campaign.brandLogoUrl ? (
                      <img
                        src={campaign.brandLogoUrl}
                        alt={campaign.brandName}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-md object-contain bg-white border border-slate-200 shrink-0"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="w-6 h-6 rounded-md bg-white border border-slate-200 text-[10px] font-extrabold text-slate-800 flex items-center justify-center shrink-0"
                      >
                        {campaign.brandLogoMark}
                      </span>
                    )}
                    <span className="text-xs font-bold text-slate-700 truncate">
                      {campaign.brandName}
                    </span>
                  </div>

                  {/* Campaign heading */}
                  <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                    {campaign.campaignTitle}
                  </h3>

                  {/* Brief description */}
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {campaign.shortDescription}
                  </p>

                  {/* Optional verified offer details */}
                  {campaign.offerDetails && (
                    <p className="text-xs font-semibold text-teal-800 leading-snug">
                      {campaign.offerDetails}
                    </p>
                  )}
                </div>

                {/* Accessible CTA link */}
                <a
                  href={targetUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="min-h-[44px] w-full px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>{campaign.ctaText}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
});
