import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  MapPin,
  Phone,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import type {
  SponsoredLocalBusiness,
  SponsoredLocalProduct,
  SponsoredStoreCategory,
} from '../types/vaani';
import { VaaniPlaceMapCard } from './VaaniPlaceMapCard';

interface SponsoredStoreScreenProps {
  business: SponsoredLocalBusiness;
  onBackHome: () => void;
  onOpenFullMaps?: (query: string) => void;
}

export const SponsoredStoreScreen: React.FC<SponsoredStoreScreenProps> = ({
  business,
  onBackHome,
  onOpenFullMaps,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | SponsoredStoreCategory>('All');
  const [activeProduct, setActiveProduct] = useState<SponsoredLocalProduct | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [bannerFailed, setBannerFailed] = useState(false);

  useEffect(() => {
    if (!activeProduct) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveProduct(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeProduct]);

  const displayName = `${business.brandName} – ${business.cityLabel.split(',')[0].trim()}`;

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'All') return business.products;
    return business.products.filter(
      (p) =>
        p.primaryCategory === selectedCategory ||
        p.categories.includes(selectedCategory)
    );
  }, [business.products, selectedCategory]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set('All', business.products.length);
    for (const cat of business.categories) {
      if (cat === 'All') continue;
      const count = business.products.filter(
        (p) => p.primaryCategory === cat || p.categories.includes(cat)
      ).length;
      map.set(cat, count);
    }
    return map;
  }, [business.products, business.categories]);

  return (
    <div className="space-y-6" data-testid={`sponsored-store-${business.id}`}>
      {/* Demo Transparency Banner */}
      <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-amber-950">
          <Info className="w-4 h-4 text-amber-700 shrink-0" />
          <span>{business.demoDisclaimer}</span>
        </div>
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[38px] px-3.5 rounded-xl bg-white hover:bg-slate-100 border border-amber-300 text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </button>
      </div>

      {/* Section 1: Business Profile */}
      <section className="rounded-3xl bg-white border border-slate-200 overflow-hidden">
        <div className="aspect-[16/9] max-h-[260px] w-full bg-amber-50 overflow-hidden">
          {bannerFailed ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-amber-900 p-6">
              <ShoppingBag className="w-10 h-10 text-amber-700" />
              <p className="text-lg font-extrabold">{displayName}</p>
            </div>
          ) : (
            <img
              src={business.bannerImageUrl}
              alt={`${displayName} storefront banner`}
              onError={() => setBannerFailed(true)}
              className="w-full h-full object-cover"
            />
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Sponsored Local Storefront
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                {displayName}
              </h1>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-bold">
              {business.cityLabel}
            </span>
          </div>

          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
            {business.introParagraph}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs sm:text-sm text-slate-700">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>{business.fullLocation}</span>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>{business.demoStoreHours}</span>
            </div>
            <div className="flex items-start gap-2">
              <Phone className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>{business.demoContactPhone}</span>
            </div>
            <div className="flex items-start gap-2">
              <Mail className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span className="truncate">{business.demoContactEmail}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Google Maps Store Location & Directions */}
      <section aria-label="Store Location and Directions" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-lg font-extrabold text-slate-900">
            Store Location &amp; Directions
          </h2>
          <span className="text-xs font-semibold text-slate-600">{business.cityLabel}</span>
        </div>
        <VaaniPlaceMapCard
          placeQuery={`Mahavir Chowk, Station Road, ${business.cityLabel}`}
          title={displayName}
          subtitle={business.fullLocation}
          compact={true}
          onOpenFullMaps={onOpenFullMaps}
        />
      </section>

      {/* Section 2: Offer Details */}
      <section className="p-5 sm:p-6 rounded-3xl bg-teal-50/70 border border-teal-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white border border-teal-200 flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5 text-teal-700" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                {business.offerDetail.saleTitle}
              </h2>
              <p className="text-sm font-bold text-teal-900">
                {business.offerDetail.discountSummary}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-900 bg-white border border-teal-200 px-3 py-1.5 rounded-xl">
            <Calendar className="w-3.5 h-3.5 text-teal-700" />
            {business.offerDetail.validityLabel}
          </span>
        </div>

        <ul className="space-y-1.5 pt-1">
          {business.offerDetail.terms.map((term) => (
            <li
              key={term}
              className="text-xs sm:text-sm text-slate-700 flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>{term}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Section 3: Product Categories */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">
            Product Categories
          </h2>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            Showing {filteredProducts.length} of {business.products.length} items
          </span>
        </div>

        <div
          className="flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Vatika product categories"
        >
          {business.categories.map((cat) => {
            const active = selectedCategory === cat;
            const count = categoryCounts.get(cat) ?? 0;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`store-category-${cat}`}
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 4: Product Catalogue */}
      <section aria-label="Product Catalogue">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map((product) => {
            const imgBroken = Boolean(brokenImages[product.id]) || !product.imageUrl;
            return (
              <article
                key={product.id}
                data-testid={`store-product-card-${product.id}`}
                className="rounded-3xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    {imgBroken ? (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-slate-600 p-4">
                        <ShoppingBag className="w-7 h-7 text-teal-700" />
                        <span className="text-xs font-semibold text-center">
                          {product.name}
                        </span>
                      </div>
                    ) : (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [product.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-rose-700 text-white text-xs font-extrabold tabular-nums">
                      {product.discountPercent}% OFF
                    </span>
                    {product.isNewArrival && (
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-900/85 text-white text-[11px] font-bold">
                        New Arrival
                      </span>
                    )}
                  </div>

                  <div className="p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-teal-800">
                      {product.primaryCategory}
                    </p>
                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                      {product.name}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {product.shortDescription}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-extrabold text-slate-900 tabular-nums">
                        ₹{product.discountedPriceInr.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-slate-500 line-through tabular-nums">
                        ₹{product.originalPriceInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveProduct(product)}
                    data-testid={`view-product-btn-${product.id}`}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    View Product
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Product Detail Modal */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-detail-title"
          data-testid="vatika-product-detail-modal"
        >
          <div className="w-full sm:max-w-lg max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl overflow-y-auto">
            <div className="relative aspect-[4/3] w-full bg-slate-100">
              {brokenImages[activeProduct.id] || !activeProduct.imageUrl ? (
                <div className="w-full h-full flex items-center justify-center text-slate-500">
                  <ShoppingBag className="w-10 h-10" />
                </div>
              ) : (
                <img
                  src={activeProduct.imageUrl}
                  alt={activeProduct.name}
                  className="w-full h-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                aria-label="Close product details"
                className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-full bg-white/95 hover:bg-white text-slate-900 shadow flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
              <span className="absolute bottom-3 left-3 px-3 py-1 rounded-xl bg-rose-700 text-white text-xs font-extrabold tabular-nums">
                Save ₹{(activeProduct.originalPriceInr - activeProduct.discountedPriceInr).toLocaleString('en-IN')} ({activeProduct.discountPercent}% OFF)
              </span>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-xs font-bold text-teal-800">
                  {displayName} · {activeProduct.primaryCategory}
                </p>
                <h3
                  id="product-detail-title"
                  className="text-xl font-extrabold text-slate-900 mt-1"
                >
                  {activeProduct.name}
                </h3>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  ₹{activeProduct.discountedPriceInr.toLocaleString('en-IN')}
                </span>
                <span className="text-sm text-slate-500 line-through tabular-nums">
                  ₹{activeProduct.originalPriceInr.toLocaleString('en-IN')}
                </span>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {activeProduct.shortDescription}
              </p>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs sm:text-sm">
                <p>
                  <span className="font-bold text-slate-900">Material & Detail:</span>{' '}
                  <span className="text-slate-700">{activeProduct.fabricNote}</span>
                </p>
                <div>
                  <span className="font-bold text-slate-900">Available Sizes (Sample):</span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {activeProduct.sizes.map((sz) => (
                      <span
                        key={sz}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-800"
                      >
                        {sz}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-500">
                Available in-store at {business.fullLocation}. Sample catalogue listing for Winter Special Sale preview.
              </p>

              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="w-full min-h-[46px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
