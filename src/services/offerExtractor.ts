import type { OfferBoxItem, OfferCategory, VaaniMessage } from '../types/vaani';
import { getLocalDateKey, getOffsetDateKey } from './newsletterClient';

export type OfferExpiryStatus = 'expiring_soon' | 'expired' | 'active' | 'none';

export function getOfferExpiryStatus(offer: OfferBoxItem): OfferExpiryStatus {
  if (!offer.expiryDateKey) return 'none';
  const todayKey = getLocalDateKey();
  if (offer.expiryDateKey < todayKey) return 'expired';
  const twoDaysOutKey = getOffsetDateKey(-2);
  if (offer.expiryDateKey <= twoDaysOutKey) return 'expiring_soon';
  return 'active';
}

function classifyOfferCategory(text: string): OfferCategory {
  const lower = text.toLowerCase();
  if (/myntra|ajio|fashion|kurta|saree|shirt|apparel|clothing|wardrobe|footwear/.test(lower)) {
    return 'Fashion & Clothing';
  }
  if (/amazon|flipkart|meesho|nykaa|shopping deal|member discount/.test(lower)) {
    return 'E-commerce';
  }
  if (/croma|samsung|electronics|laptop|tv|headphone|speaker|appliance|smartphone/.test(lower)) {
    return 'Electronics';
  }
  if (/domino|pizza|swiggy|zomato|restaurant|dining|bhojanalaya|cafe|food|meal/.test(lower)) {
    return 'Food & Restaurants';
  }
  if (/bigbasket|dmart|grocery|groceries|vegetable|pantry|milk|kirana|staple/.test(lower)) {
    return 'Grocery & Daily Needs';
  }
  if (/makemytrip|irctc|hotel|flight|train|travel|tour|holiday|stay/.test(lower)) {
    return 'Travel & Hotels';
  }
  if (/local|medical|store|pharmacy|market|co-op|bazaar|counter/.test(lower)) {
    return 'Local Stores';
  }
  return 'Other Offers';
}

function extractDiscountLabel(text: string): string {
  const pctMatch = text.match(/((?:up\s*to|flat|extra)?\s*\d{1,2}%\s*off)/i);
  if (pctMatch) return pctMatch[1].trim();
  const inrMatch = text.match(/((?:up\s*to|flat|save|extra)?\s*(?:₹|rs\.?)\s*[\d,]+\s*(?:off|cashback|savings)?)/i);
  if (inrMatch) return inrMatch[1].trim();
  if (/buy\s*1\s*get\s*1/i.test(text)) return 'Buy 1 Get 1';
  return 'Special Offer';
}

/**
 * Future/Live Connected Account Extraction Engine:
 * Automatically identifies promotional messages from authorised Gmail/SMS feeds
 * without modifying, moving, or deleting original messages, and excludes personal
 * bank OTPs, UPI debits, and utility bill-due reminders.
 */
export function extractOffersFromAuthorizedMessages(
  messages: VaaniMessage[]
): OfferBoxItem[] {
  const todayKey = getLocalDateKey();
  const nowIso = new Date().toISOString();

  return messages
    .filter((msg) => {
      if (msg.isDemo) return false;
      const combined = `${msg.title} ${msg.sender} ${msg.originalText}`.toLowerCase();
      const isPersonalBankingOrOtp =
        /\b(otp|cvv|debited|credited|upi ref|a\/c|balance|electricity bill|ration card|appointment)\b/i.test(
          combined
        );
      if (isPersonalBankingOrOtp) return false;

      return /\b(%\s*off|flat\s+\d+|discount|coupon|voucher|cashback|sale|buy\s*1\s*get\s*1|deal|special offer|savings)\b/i.test(
        combined
      );
    })
    .map((msg) => {
      const combined = `${msg.title} ${msg.originalText}`;
      const category = classifyOfferCategory(`${msg.sender} ${combined}`);
      const discountLabel = extractDiscountLabel(combined);

      return {
        id: `live-offer-${msg.id}`,
        brandName: msg.sender,
        category,
        headline: msg.title,
        discountLabel,
        shortDescription: msg.simpleExplanation.en || msg.originalText.slice(0, 140),
        fullDescription: msg.originalText,
        termsAndConditions: 'Extracted automatically from your authorised Gmail message.',
        receivedDateKey: todayKey,
        receivedDateLabel: msg.dateLabel,
        receivedTimeLabel: '',
        receivedAtIso: nowIso,
        originalMessageText: msg.originalText,
        sourceChannel: msg.channel,
        officialUrl: 'https://mail.google.com/',
        isDemo: false,
        sourceAccountId: msg.sourceAccountId,
        sourceAccountEmail: msg.sourceAccountEmail,
      };
    });
}
