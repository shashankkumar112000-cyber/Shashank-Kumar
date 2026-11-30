import type { VaaniMessage } from '../types/vaani';

export type SpamCategoryLabel =
  | 'Phishing / Fake KYC'
  | 'Lottery / Prize Scam'
  | 'Investment Scam'
  | 'Loan / Betting Spam'
  | 'Unwanted Promotion'
  | 'Marked by You';

export interface SpamClassificationResult {
  isSpam: boolean;
  reason?: string;
  categoryLabel?: SpamCategoryLabel;
}

const TRUSTED_SERVICE_WHITELIST_RX =
  /\b(irctc|pnr|rajdhani|indigo|6e-\d|air india|vistara|uppcl|jal sansthan|indane|bharatgas|hp gas|pm-kisan|nfsa|ration card|jeevan pramaan|opd desk|district hospital|aiims|dr\.|jiocare|airtel|bsnl|uidai|aadhaar|digilocker|cbse|university|state bank of india|hdfc bank|icici bank|sbi pension|amazon\.in|flipkart|bluedart)\b/i;

const LEGITIMATE_TRANSACTION_OR_ALERT_RX =
  /\b(a\/c\s*[x*\d]+.*(?:credited|debited)|upi\s*ref|clear available balance|available bal|delivery authentication code|autopay mandate|prepaid recharge.*successful|plan.*expiring on|otp\s*(?:is|for)|one[\s-]?time[\s-]?password|boarding pass|scheduled for tomorrow)\b/i;

export function detectAutomaticSpam(msg: VaaniMessage): SpamClassificationResult {
  const combined = `${msg.sender} ${msg.title} ${msg.originalText}`;
  const lower = combined.toLowerCase();

  // Check explicit phishing / scam URL indicators first (even if impersonating SBI/UPPCL/Courier)
  const hasShortOrSuspiciousLink =
    /\b(?:https?:\/\/)?(?:bit\.ly|tinyurl\.com|t\.ly|rb\.gy|cutt\.ly|is\.gd)\/\S+/i.test(lower) ||
    /\bhttps?:\/\/[a-z0-9.-]+\.(?:xyz|top|click|win|vip|loan|buzz|icu|tk)\b/i.test(lower);

  const hasFakeKycPhishing =
    (/\b(kyc|pan|aadhaar|account|sim|netbanking|wallet)\b/i.test(lower) &&
      /\b(suspend(?:ed)?|block(?:ed)?\s*(?:today|within|in\s*\d+\s*hr)|deactivat(?:ed?|ing)|freeze|frozen|permanent(?:ly)?\s*close)\b/i.test(
        lower
      ) &&
      (hasShortOrSuspiciousLink || /\b(click\s*(?:here|link|now)|update\s*immediately|verify\s*now)\b/i.test(lower))) ||
    /\b(electricity|power)\s*(?:connection\s*)?(?:will\s*be\s*)?disconnect(?:ed)?\s*(?:tonight|today)\b[\s\S]{0,160}\b(?:call|contact|whatsapp)\b[\s\S]{0,40}\b(?:\+?91[-\s]?)?\d{10}\b/i.test(
      lower
    ) ||
    (/\b(customs|parcel|courier)\s*(?:held|on hold|seized)\b/i.test(lower) &&
      (hasShortOrSuspiciousLink || /\bpay\s*(?:rs\.?|inr|₹)?\s*[\d,.]+\s*(?:to\s*release|clearance)\b/i.test(lower))) ||
    (/\b(income tax|tax refund)\b/i.test(lower) &&
      (hasShortOrSuspiciousLink || /\bclaim\s*(?:your\s*)?refund\b/i.test(lower)));

  if (hasFakeKycPhishing) {
    return {
      isSpam: true,
      categoryLabel: 'Phishing / Fake KYC',
      reason: 'Suspicious urgency, unverified link, or impersonated KYC/disconnection threat.',
    };
  }

  // 2. Lottery / Prize / Lucky Draw Scams
  if (
    /\b(lottery|lucky\s*draw|kbc\s*(?:winner|prize)|jackpot|bumper\s*prize|congratulations!?\s*you\s*(?:have\s*)?won|won\s*(?:rs\.?|inr|₹)?\s*[\d,]+\s*(?:lakh|crore|cash|prize)|claim\s*(?:your\s*)?(?:prize|reward|iphone|car))\b/i.test(
      lower
    )
  ) {
    return {
      isSpam: true,
      categoryLabel: 'Lottery / Prize Scam',
      reason: 'Unsolicited prize or lottery claim asking for contact or fee.',
    };
  }

  // 3. Suspicious Investment / Crypto / Guaranteed Return / Work-from-home Scams
  if (
    /\b(guaranteed\s*\d{2,3}%\s*return|double\s*your\s*money|risk[-\s]*free\s*(?:crypto|trading|profit)|join\s*(?:our\s*)?(?:vip\s*)?(?:telegram|whatsapp)\s*(?:group|channel)|earn\s*(?:rs\.?|inr|₹)\s*[\d,]+\s*(?:daily|per\s*day)\s*(?:from\s*home|part[-\s]*time|liking\s*videos))\b/i.test(
      lower
    )
  ) {
    return {
      isSpam: true,
      categoryLabel: 'Investment Scam',
      reason: 'Unrealistic guaranteed returns or suspicious Telegram/WhatsApp money scheme.',
    };
  }

  // 4. Dubious Instant Loan / Casino / Betting Spam
  if (
    /\b(pre-?approved\s*(?:instant\s*)?loan\s*(?:up\s*to\s*)?(?:rs\.?|inr|₹)?\s*[\d,]+\s*(?:lakh)?\s*(?:with\s*)?(?:zero|no)\s*(?:cibil|documents)|win\s*real\s*cash|rummy\s*circle\s*bonus|online\s*casino\s*(?:bonus|jackpot)|betting\s*bonus)\b/i.test(
      lower
    )
  ) {
    return {
      isSpam: true,
      categoryLabel: 'Loan / Betting Spam',
      reason: 'Unsolicited instant loan or gambling/betting promotion.',
    };
  }

  // Safe-list guard so legitimate bills, bank alerts, travel, healthcare, OTPs, and opt-in deals aren't flagged as generic promo spam
  if (
    TRUSTED_SERVICE_WHITELIST_RX.test(combined) ||
    LEGITIMATE_TRANSACTION_OR_ALERT_RX.test(combined)
  ) {
    return { isSpam: false };
  }

  // 5. Aggressive Unwanted Marketing / Telemarketing Spam
  if (
    /\b(act\s*fast!?\s*(?:limited|final)\s*(?:slots|offer)|exclusive\s*vip\s*(?:card|loan|deal)\s*expires\s*in\s*\d+\s*min|stop\s*promo\s*call|unwanted\s*telemarketing|free\s*holiday\s*voucher\s*worth\s*(?:rs\.?|inr|₹))\b/i.test(
      lower
    ) ||
    hasShortOrSuspiciousLink
  ) {
    return {
      isSpam: true,
      categoryLabel: 'Unwanted Promotion',
      reason: 'Unsolicited high-pressure promotional message or shortened external link.',
    };
  }

  return { isSpam: false };
}

export function classifyMessageSpam(
  msg: VaaniMessage,
  options: {
    manualSpamIds: Set<string>;
    restoredNonSpamIds: Set<string>;
  }
): SpamClassificationResult {
  if (options.manualSpamIds.has(msg.id)) {
    return {
      isSpam: true,
      categoryLabel: 'Marked by You',
      reason: 'Manually moved to Spam Messages.',
    };
  }

  if (options.restoredNonSpamIds.has(msg.id)) {
    return { isSpam: false };
  }

  return detectAutomaticSpam(msg);
}
