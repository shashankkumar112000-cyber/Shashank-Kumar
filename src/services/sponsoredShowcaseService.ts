import type { SponsoredCampaign } from '../types/vaani';

import flowersGiftImg from '../assets/images/showcase_flowers_gifts_1795582050034.jpg';
import electronicsImg from '../assets/images/showcase_electronics_lifestyle_1795582050089.jpg';
import fashionWardrobeImg from '../assets/images/showcase_fashion_wardrobe_1795582050640.jpg';
import homeEssentialsImg from '../assets/images/showcase_home_essentials_1795582050898.jpg';
import freshGroceriesImg from '../assets/images/showcase_fresh_groceries_1795582052125.jpg';

const STORAGE_KEY = 'vaanisetu_sponsored_campaigns_v1';

export const DEFAULT_SPONSORED_CAMPAIGNS: SponsoredCampaign[] = [
  {
    id: 'campaign_fnp',
    brandName: 'FNP',
    brandLogoMark: 'FNP',
    productImages: [flowersGiftImg],
    campaignTitle: 'Make Every Moment Special',
    shortDescription:
      'Fresh bouquets, celebration cakes and thoughtful gift hampers for family occasions.',
    offerDetails: 'Same-day gift delivery in select cities',
    ctaText: 'Explore Gifts',
    destinationUrl: 'https://www.fnp.com/',
    monetizationModel: 'sponsored_placement',
    startDate: '2026-11-01',
    endDate: '2027-03-31',
    isActive: true,
    isSponsored: true,
  },
  {
    id: 'campaign_flipkart',
    brandName: 'Flipkart',
    brandLogoMark: 'FK',
    productImages: [electronicsImg],
    campaignTitle: 'Big Shopping Days Are Coming!',
    shortDescription:
      'Browse smartphones, everyday appliances and value electronics from trusted sellers.',
    offerDetails: 'Official storefront & seasonal catalog',
    ctaText: 'Explore Offers',
    destinationUrl: 'https://www.flipkart.com/',
    monetizationModel: 'campaign_based',
    startDate: '2026-11-01',
    endDate: '2027-03-31',
    isActive: true,
    isSponsored: true,
  },
  {
    id: 'campaign_myntra',
    brandName: 'Myntra',
    brandLogoMark: 'MY',
    productImages: [fashionWardrobeImg],
    campaignTitle: 'Refresh Your Wardrobe',
    shortDescription:
      'Comfortable ethnic wear, footwear and everyday clothing across popular Indian brands.',
    offerDetails: 'Curated seasonal fashion collection',
    ctaText: 'Explore Collection',
    destinationUrl: 'https://www.myntra.com/',
    monetizationModel: 'affiliate_commission',
    startDate: '2026-11-01',
    endDate: '2027-03-31',
    isActive: true,
    isSponsored: true,
  },
  {
    id: 'campaign_amazon',
    brandName: 'Amazon',
    brandLogoMark: 'AZ',
    productImages: [homeEssentialsImg],
    campaignTitle: "Discover Products You'll Love",
    shortDescription:
      'Home and kitchen essentials, personal care items and household supplies delivered home.',
    offerDetails: 'Verified marketplace catalog',
    ctaText: 'Shop Now',
    destinationUrl: 'https://www.amazon.in/',
    monetizationModel: 'affiliate_commission',
    startDate: '2026-11-01',
    endDate: '2027-03-31',
    isActive: true,
    isSponsored: true,
  },
  {
    id: 'campaign_bigbasket',
    brandName: 'BigBasket',
    brandLogoMark: 'BB',
    productImages: [freshGroceriesImg],
    campaignTitle: 'Fresh Daily Essentials',
    shortDescription:
      'Farm-fresh vegetables, grains, pulses and kitchen staples for your weekly shopping.',
    offerDetails: 'Scheduled doorstep grocery delivery',
    ctaText: 'Explore Fresh',
    destinationUrl: 'https://www.bigbasket.com/',
    monetizationModel: 'sponsored_placement',
    startDate: '2026-11-01',
    endDate: '2027-03-31',
    isActive: true,
    isSponsored: true,
  },
];

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isCampaignWithinSchedule(
  campaign: SponsoredCampaign,
  referenceDateIso: string = getTodayIsoDate()
): boolean {
  if (!campaign.isActive || !campaign.isSponsored) return false;
  if (campaign.startDate && referenceDateIso < campaign.startDate) return false;
  if (campaign.endDate && referenceDateIso > campaign.endDate) return false;
  return true;
}

export function getActiveSponsoredCampaigns(
  campaigns: SponsoredCampaign[],
  referenceDateIso: string = getTodayIsoDate()
): SponsoredCampaign[] {
  return campaigns.filter((c) => isCampaignWithinSchedule(c, referenceDateIso));
}

export function loadSponsoredCampaigns(): SponsoredCampaign[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SPONSORED_CAMPAIGNS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_SPONSORED_CAMPAIGNS;
    return parsed as SponsoredCampaign[];
  } catch {
    return DEFAULT_SPONSORED_CAMPAIGNS;
  }
}

export function saveSponsoredCampaigns(campaigns: SponsoredCampaign[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(campaigns));
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function addSponsoredCampaign(
  campaigns: SponsoredCampaign[],
  newCampaign: SponsoredCampaign
): SponsoredCampaign[] {
  const updated = [...campaigns, { ...newCampaign, isSponsored: true as const }];
  saveSponsoredCampaigns(updated);
  return updated;
}

export function updateSponsoredCampaign(
  campaigns: SponsoredCampaign[],
  campaignId: string,
  patch: Partial<Omit<SponsoredCampaign, 'id' | 'isSponsored'>>
): SponsoredCampaign[] {
  const updated = campaigns.map((item) =>
    item.id === campaignId ? { ...item, ...patch, isSponsored: true as const } : item
  );
  saveSponsoredCampaigns(updated);
  return updated;
}

export function removeSponsoredCampaign(
  campaigns: SponsoredCampaign[],
  campaignId: string
): SponsoredCampaign[] {
  const updated = campaigns.filter((item) => item.id !== campaignId);
  saveSponsoredCampaigns(updated);
  return updated;
}

export function buildPartnerDestinationUrl(campaign: SponsoredCampaign): string {
  try {
    const url = new URL(campaign.destinationUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return 'https://www.amazon.in/';
    }
    if (campaign.affiliateParam && campaign.affiliateParam.trim()) {
      const cleanParam = campaign.affiliateParam.trim().replace(/^[?&]+/, '');
      const [key, value] = cleanParam.split('=');
      if (key) {
        url.searchParams.set(key, value ?? '');
      }
    }
    return url.toString();
  } catch {
    return campaign.destinationUrl;
  }
}
