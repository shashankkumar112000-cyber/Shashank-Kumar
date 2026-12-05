export type LanguageCode =
  | 'hinglish'
  | 'hi'
  | 'en'
  | 'mr'
  | 'ta'
  | 'te'
  | 'bn'
  | 'gu'
  | 'kn'
  | 'pa'
  | 'ml';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  speechLang: string;
  ttsLang: string;
  samplePrompt: string;
}

export type MessageCategory = 'Banking' | 'Bills' | 'Healthcare' | 'Government' | 'Other';

export type MessageImportance = 'urgent' | 'important' | 'normal';

export interface VaaniMessage {
  id: string;
  category: MessageCategory;
  sender: string;
  channel: 'Demo SMS' | 'Demo Email' | 'Gmail';
  dateLabel: string;
  isToday: boolean;
  importance: MessageImportance;
  isDemo: boolean;
  title: string;
  originalText: string;
  sensitiveSnippet?: string;
  hasSensitiveOtpOrPin?: boolean;
  simpleExplanation: {
    en: string;
    hi: string;
    hinglish: string;
  };
  linkedDeadlineId?: string;
  unread?: boolean;
  sourceAccountId?: string;
  sourceAccountEmail?: string;
}

export type DeadlineStatus = 'due_today' | 'upcoming' | 'overdue' | 'completed';

export interface DeadlineTask {
  id: string;
  title: string;
  titleHi: string;
  deadlineLabel: string;
  dueCategory: Exclude<DeadlineStatus, 'completed'>;
  completed: boolean;
  completedAtLabel?: string;
  sourceName: string;
  linkedMessageId: string;
  actionSummary: string;
  actionSummaryHi: string;
  amountLabel?: string;
  isDemo: boolean;
}

export interface ConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestampLabel: string;
  referencedMessageIds?: string[];
  safetyNote?: string;
  needsClarification?: boolean;
}

export interface ConversationSession {
  id: string;
  title: string;
  language: LanguageCode;
  updatedAtLabel: string;
  isDemo: boolean;
  contextMessageId?: string;
  turns: ConversationTurn[];
}

export type ScreenName =
  | 'home'
  | 'messages'
  | 'gmail'
  | 'gmail-detail'
  | 'saved-messages'
  | 'spam-messages'
  | 'message-detail'
  | 'updates'
  | 'deadlines'
  | 'history'
  | 'conversation-detail'
  | 'languages'
  | 'accounts'
  | 'money-summary'
  | 'custom-space'
  | 'message-watch'
  | 'family-connect'
  | 'newsletter-reader'
  | 'newsletter-detail'
  | 'offerbox'
  | 'offerbox-detail'
  | 'hidden-features'
  | 'sponsored-store'
  | 'khaas-pal'
  | 'maps-explorer'
  | 'my-activities';

export interface NavEntry {
  screen: ScreenName;
  messageId?: string;
  gmailEmailId?: string;
  gmailAccountId?: string;
  conversationId?: string;
  trackerId?: string;
  newsletterId?: string;
  offerId?: string;
  moneyTab?: MoneyTabFilter;
  sponsoredBrandId?: string;
  khaasPalId?: string;
  khaasPalTab?: 'received' | 'create' | 'sent';
  initialMapQuery?: string;
}

export type GmailConnectionMode = 'disconnected' | 'demo_simulated' | 'oauth_live';
export type SmsConnectionMode = 'disconnected' | 'demo_simulated';

export type ConnectedGmailAccountStatus =
  | 'connected'
  | 'session_expired'
  | 'revoked'
  | 'error';

export interface ConnectedGmailAccount {
  id: string;
  email: string;
  displayName?: string;
  slotName: string;
  status: ConnectedGmailAccountStatus;
  permissionStatus?: 'granted' | 'revoked' | 'expired';
  hasRefreshToken?: boolean;
  scopes?: string[];
  canModifyGmail?: boolean;
  isLoading: boolean;
  error: string | null;
  emailCount: number;
  newsletterCount: number;
  lastSyncedAtIso?: string;
  lastSyncedLabel?: string;
  connectedAtIso: string;
}

export type GmailEmailCategory =
  | 'Personal'
  | 'Offers & Promotions'
  | 'Professional / Work'
  | 'Social'
  | 'Finance & Banking'
  | 'Travel & Bookings'
  | 'Other';

export type GmailCategoryFilter = 'All Emails' | GmailEmailCategory;

export type GmailSecondaryFilter =
  | 'all'
  | 'unread'
  | 'read'
  | 'saved'
  | 'attachments';

export type GmailDateFilterPreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'previous_month'
  | 'custom';

export interface GmailEmailAttachment {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  attachmentId?: string;
}

export interface GmailEmailItem {
  id: string;
  gmailMessageId: string;
  threadId?: string;
  accountId: string;
  accountEmail: string;
  senderName: string;
  senderEmail: string;
  toRecipients: string;
  ccRecipients?: string;
  subject: string;
  snippet: string;
  textBody?: string;
  htmlBody?: string;
  receivedAtIso: string;
  receivedAtMs: number;
  dateKey: string;
  dateLabel: string;
  timeLabel: string;
  category: GmailEmailCategory;
  isUnread: boolean;
  hasAttachments: boolean;
  attachments: GmailEmailAttachment[];
  extractedInfo?: string;
  labelIds?: string[];
  isDemo?: boolean;
}

export interface GmailInboxPageResult {
  emails: GmailEmailItem[];
  nextPageToken?: string | null;
  resultSizeEstimate?: number;
}

export interface VerifiedMobileInfo {
  verified: boolean;
  countryCode: string;
  nationalNumber: string;
  e164Phone: string;
  maskedPhone: string;
  verifiedAtIso?: string;
}

export interface AuthConfigStatus {
  googleOAuthConfigured: boolean;
  smsOtpConfigured: boolean;
  smsProvider: 'twilio_verify' | 'twilio_sms' | 'msg91' | 'none';
  redirectUri: string;
  sessionPolicy: {
    maxAgeDays: number;
    idleTimeoutDays: number;
    slidingRenewal: boolean;
  };
}

export interface VaaniSessionInfo {
  authenticated: boolean;
  sessionExpired: boolean;
  user: {
    id: string;
    email: string;
    displayName?: string;
  } | null;
  session: {
    rememberMe: boolean;
    createdAtIso: string;
    lastActiveAtIso: string;
    expiresAtIso: string;
  } | null;
  csrfToken: string | null;
  gmailAccounts: ConnectedGmailAccount[];
  mobileVerification: VerifiedMobileInfo | null;
}

export interface MobileOtpSendResult {
  challengeId: string;
  maskedPhone: string;
  e164Phone: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  maxAttempts: number;
}

export type VoiceModalPhase =
  | 'closed'
  | 'listening'
  | 'review'
  | 'processing'
  | 'answer';

export type SpendingCategory = 'Food' | 'Shopping' | 'Travel' | 'Bills' | 'Transfers';

export type MoneyPeriodFilter = 'week' | 'month' | 'six_months' | 'year' | 'custom';

export type MoneyTabFilter = MoneyPeriodFilter | 'autopay' | 'recharge' | 'cashback_offers';

export type PaymentOfferPlatform =
  | 'Paytm'
  | 'PhonePe'
  | 'Google Pay'
  | 'Amazon Pay'
  | 'BHIM'
  | 'CRED'
  | 'MobiKwik'
  | 'Other Payment App';

export type PaymentOfferType = 'cashback' | 'discount' | 'reward';

export type PaymentOfferStatus = 'active' | 'expiring_soon' | 'expired' | 'unknown_expiry';

export interface PaymentOfferRecord {
  id: string;
  paymentPlatform: PaymentOfferPlatform;
  merchantName: string | null;
  offerType: PaymentOfferType;
  offerTypeLabel: string;
  applicableActivity: string;
  cashbackAmount: number | null;
  discountAmount: number | null;
  rewardLabel: string | null;
  minimumTransactionAmount: number | null;
  maximumCashbackLimit: number | null;
  offerDescription: string;
  expiryDate: string | null;
  termsAndConditions: string | null;
  offerLink: string | null;
  offerStatus: PaymentOfferStatus;
  sourceMessageId?: string;
  sourcePlatform: FinanceSourceChannel;
  sourceFingerprint: string;
  rawText: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AutoPayPaymentStatus =
  | 'activated'
  | 'upcoming'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type AutoPayMandateStatus = 'active' | 'paused' | 'cancelled' | 'expired';

export type FinanceSourceChannel =
  | 'Demo SMS'
  | 'Demo Email'
  | 'Gmail'
  | 'Notification'
  | 'Manual';

export interface AutoPayMandate {
  id: string;
  serviceName: string;
  amount: number | null;
  mandateLimit: number | null;
  activationDate: string | null;
  nextPaymentDate: string | null;
  lastPaymentDate: string | null;
  paymentFrequency: string | null;
  paymentStatus: AutoPayPaymentStatus;
  mandateStatus: AutoPayMandateStatus;
  paymentMethod: string | null;
  sourceMessageId?: string;
  relatedMessageIds?: string[];
  sourceFingerprint: string;
  sourceChannel: FinanceSourceChannel;
  rawText: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MobileRechargeRecord {
  id: string;
  operator: string;
  amount: number | null;
  rechargeDate: string | null;
  validityDays: number | null;
  expiryDate: string | null;
  dataAllowance: string | null;
  callingBenefits: string | null;
  planDetails: string | null;
  mobileNumberMasked: string | null;
  sourceMessageId?: string;
  relatedMessageIds?: string[];
  sourceFingerprint: string;
  sourceChannel: FinanceSourceChannel;
  rawText: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AutoPayReminderPreset = '2' | '3' | '5' | '7' | 'custom';

export interface AutoPayNotificationSettings {
  preset: AutoPayReminderPreset;
  daysBefore: number;
}

export interface FinanceReminderRecord {
  id: string;
  reminderType: 'autopay' | 'recharge';
  relatedRecordId: string;
  title: string;
  serviceOrOperator: string;
  amount: number | null;
  mandateLimit?: number | null;
  targetDate: string;
  reminderDate: string;
  daysBefore: number;
  daysRemaining: number;
  paymentFrequency?: string | null;
  validityDays?: number | null;
  mobileNumberMasked?: string | null;
  notificationStatus: 'active' | 'dismissed' | 'resolved';
  dismissKey: string;
  dismissedAt: string | null;
  sourceMessageId?: string;
  relatedMessageIds?: string[];
}

export type MessageHomeVisibilityFilter = 'all' | 'visible' | 'hidden';

export interface MessageHomeVisibilityState {
  status: 'visible' | 'hidden' | 'unpinned';
  isPrimaryNotificationMessage: boolean;
  label?: string;
}

export interface IngestedFinanceMessage {
  id: string;
  rawText: string;
  sender: string;
  dateIso: string;
  channel: FinanceSourceChannel;
  sourceMessageId?: string;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string;
  sourceMessageId?: string;
  direction: 'received' | 'spent';
  amount: number;
  counterparty: string;
  purpose: string;
  repeatKey?: string;
  category: SpendingCategory;
  dateIso: string; // YYYY-MM-DD
  dateLabel: string;
  channel: 'Demo SMS' | 'Demo Email' | 'Gmail';
  rawText: string;
  isDemo: boolean;
  sourceAccountId?: string;
  sourceAccountEmail?: string;
}

export interface CategoryBreakdownItem {
  category: SpendingCategory;
  totalAmount: number;
  count: number;
  percentage: number;
}

export interface RepeatedSpendingItem {
  key: string;
  label: string;
  purpose: string;
  totalAmount: number;
  count: number;
  category: SpendingCategory;
}

export type TrackerTopic =
  | 'healthcare'
  | 'banking_payments'
  | 'bills'
  | 'government'
  | 'shopping_orders'
  | 'travel'
  | 'education_exams'
  | 'deadlines';

export interface CustomTracker {
  id: string;
  name: string;
  presetRole: 'patient' | 'business' | 'student' | 'custom';
  topics: TrackerTopic[];
  keywords: string[];
  createdAtLabel: string;
}

export type NotificationCombo =
  | 'sound_only'
  | 'vibration_only'
  | 'voice_only'
  | 'sound_vibration'
  | 'voice_vibration'
  | 'sound_voice_vibration';

export type SoundPreset = 'chime' | 'bell' | 'alert_tone' | 'gentle_ping';

export type VibrationPatternType = 'short' | 'long' | 'repeated';

export interface MessageWatchPreferences {
  combination: NotificationCombo;
  soundEnabled: boolean;
  soundPreset: SoundPreset;
  soundVolume: number;
  vibrationEnabled: boolean;
  vibrationPattern: VibrationPatternType;
  voiceEnabled: boolean;
  voiceLanguage: LanguageCode;
  voiceSpeed: number;
  voiceVolume: number;
}

export type MessageWatchStatus = 'active' | 'paused' | 'received';

export interface MessageWatchAlert {
  id: string;
  alertName: string;
  sender: string;
  keywords: string[];
  description: string;
  category: MessageCategory;
  status: MessageWatchStatus;
  keepMonitoring: boolean;
  createdAtLabel: string;
  notificationCombo: NotificationCombo;
  matchedMessageIds: string[];
  lastMatchedAtLabel?: string;
}

export interface MessageWatchEvent {
  id: string;
  alertId: string;
  alertName: string;
  messageId: string;
  messageTitle: string;
  sender: string;
  triggeredAtLabel: string;
  channelsUsed: string;
  dismissed: boolean;
}

export type MonetizationModel =
  | 'sponsored_placement'
  | 'affiliate_commission'
  | 'campaign_based';

export interface SponsoredCampaign {
  id: string;
  brandName: string;
  brandLogoUrl?: string;
  brandLogoMark: string;
  productImages: string[];
  campaignTitle: string;
  shortDescription: string;
  offerDetails?: string;
  ctaText: string;
  destinationUrl: string;
  affiliateParam?: string;
  monetizationModel: MonetizationModel;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  isActive: boolean;
  isSponsored: true;
}

export interface NewsletterItem {
  id: string;
  subject: string;
  senderName: string;
  senderEmail: string;
  category?: string;
  receivedAtIso: string;
  dateKey: string; // YYYY-MM-DD in local time
  dateLabel: string;
  timeLabel: string;
  snippet: string;
  thumbnailUrl?: string;
  htmlBody?: string;
  textBody?: string;
  sourceType: 'gmail' | 'demo';
  isDemo?: boolean;
  sourceAccountId?: string;
  sourceAccountEmail?: string;
}

export interface NewsletterSummarySection {
  heading?: string;
  content: string;
}

export interface NewsletterSummaryResult {
  newsletterId: string;
  language: LanguageCode;
  contentHash: string;
  headline: string;
  sections: NewsletterSummarySection[];
  summaryText: string;
  estimatedListenSeconds: number;
  generatedAtIso: string;
}

export type OfferCategory =
  | 'Fashion & Clothing'
  | 'E-commerce'
  | 'Electronics'
  | 'Food & Restaurants'
  | 'Grocery & Daily Needs'
  | 'Travel & Hotels'
  | 'Local Stores'
  | 'Other Offers';

export type OfferDateFilter =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'expiring_soon'
  | 'expired';

export interface OfferBoxItem {
  id: string;
  brandName: string;
  category: OfferCategory;
  headline: string;
  discountLabel: string;
  shortDescription: string;
  fullDescription: string;
  couponNote?: string;
  termsAndConditions?: string;
  imageUrl?: string;
  receivedDateKey: string;
  receivedDateLabel: string;
  receivedTimeLabel: string;
  receivedAtIso: string;
  expiryDateKey?: string;
  expiryDateLabel?: string;
  originalMessageText: string;
  sourceChannel: 'Demo SMS' | 'Demo Email' | 'Gmail';
  officialUrl: string;
  isDemo: boolean;
  sourceAccountId?: string;
  sourceAccountEmail?: string;
}

export type BuiltInHomeFeatureId =
  | 'messages'
  | 'gmail'
  | 'ask_anything'
  | 'updates'
  | 'deadlines'
  | 'money_summary'
  | 'custom_space'
  | 'newsletter_reader'
  | 'offerbox'
  | 'saved_messages'
  | 'spam_messages'
  | 'message_watch'
  | 'family_connect'
  | 'khaas_pal'
  | 'my_activities';

export type HomeFeatureId = BuiltInHomeFeatureId | `custom:${string}`;

export type SponsoredStoreCategory =
  | 'All'
  | 'Winter Collection'
  | "Men's Clothing"
  | "Women's Clothing"
  | 'Kidswear'
  | 'Winter Jackets'
  | 'Sweaters and Hoodies'
  | 'Footwear'
  | 'Seasonal Fashion'
  | 'New Arrivals';

export interface SponsoredLocalProduct {
  id: string;
  name: string;
  primaryCategory: Exclude<SponsoredStoreCategory, 'All'>;
  categories: Array<Exclude<SponsoredStoreCategory, 'All'>>;
  originalPriceInr: number;
  discountedPriceInr: number;
  discountPercent: number;
  imageUrl?: string;
  swatchColor: string;
  accentColor: string;
  sizes: string[];
  fabricNote: string;
  shortDescription: string;
  isNewArrival?: boolean;
  isSampleDemo: true;
}

export interface SponsoredLocalBusiness {
  id: string;
  brandName: string;
  cityLabel: string;
  fullLocation: string;
  sponsoredTag: string;
  bannerTitle: string;
  offerHeadline: string;
  shortDescription: string;
  ctaLabel: string;
  bannerImageUrl: string;
  introParagraph: string;
  demoDisclaimer: string;
  demoContactPhone: string;
  demoContactEmail: string;
  demoStoreHours: string;
  offerDetail: {
    saleTitle: string;
    discountSummary: string;
    validityLabel: string;
    terms: string[];
  };
  categories: SponsoredStoreCategory[];
  products: SponsoredLocalProduct[];
  isSampleDemo: true;
}

export type PaymentAppId = 'gpay' | 'phonepe' | 'paytm' | 'other';

export type AndroidNotificationPermissionStatus =
  | 'granted'
  | 'denied'
  | 'unavailable_in_browser';

export interface IncomingPaymentNotificationPayload {
  id: string;
  appId?: PaymentAppId;
  packageName?: string;
  title: string;
  body: string;
  postedAtMs?: number;
}

export interface DetectedNotificationTransaction {
  id: string;
  fingerprint: string;
  appId: PaymentAppId;
  appName: string;
  amount: number | null;
  direction: 'received' | 'spent' | 'unknown';
  counterparty: string;
  category: SpendingCategory;
  dateIso: string;
  dateLabel: string;
  timeLabel: string;
  referenceId?: string;
  description?: string;
  sourceLabel: 'Detected from notification';
  rawNotificationText: string;
  needsConfirmation: boolean;
  isUserEdited?: boolean;
  isSampleTest?: boolean;
}

export interface SmartExpenseTrackingState {
  enabledApps: Record<PaymentAppId, boolean>;
  trackingPaused: boolean;
  consentAccepted: boolean;
  transactions: DetectedNotificationTransaction[];
}

export type AudioDigestListeningMode = 'new_only' | 'all';

export interface AudioDigestPreferences {
  selectedFeatureIds: HomeFeatureId[];
  listeningMode: AudioDigestListeningMode;
  announceEmptySections: boolean;
}

export type AudioDigestBucket =
  | 'urgent_updates'
  | 'deadlines'
  | 'messages'
  | 'financial'
  | 'offers_family'
  | 'newsletters'
  | 'empty_notice';

export interface AudioDigestItem {
  id: string;
  dedupKey: string;
  featureId: HomeFeatureId;
  featureTitle: string;
  bucket: AudioDigestBucket;
  title: string;
  sourceLabel: string;
  summarySpeechText: string;
  fullSpeechText?: string;
  hasFullContent: boolean;
  isUrgentOrUnread?: boolean;
  navigateTarget?: NavEntry;
}

export type KhaasPalExperienceType =
  | 'invitation'
  | 'greeting'
  | 'celebration'
  | 'surprise_message'
  | 'memory'
  | 'event_page';

export type KhaasPalCategoryId =
  | 'birthday'
  | 'wedding'
  | 'engagement'
  | 'anniversary'
  | 'housewarming'
  | 'party'
  | 'graduation'
  | 'festival'
  | 'custom';

export type KhaasPalFilterTab =
  | 'all'
  | 'birthdays'
  | 'weddings'
  | 'anniversaries'
  | 'housewarming'
  | 'other';

export type KhaasPalInteractionStyle =
  | 'open_envelope'
  | 'reveal_surprise'
  | 'event_countdown'
  | 'elegant_card'
  | 'photo_memory';

export type KhaasPalRsvpStatus = 'pending' | 'accepted' | 'maybe' | 'declined';

export type KhaasPalThemeColorId =
  | 'lavender_peach'
  | 'royal_gold'
  | 'rose_blush'
  | 'saffron_warm'
  | 'emerald_festive'
  | 'midnight_plum';

export interface KhaasPalCategoryMeta {
  id: KhaasPalCategoryId;
  label: string;
  shortLabel: string;
  filterGroup: Exclude<KhaasPalFilterTab, 'all'>;
  tagline: string;
  defaultTitle: string;
  defaultTheme: KhaasPalThemeColorId;
  defaultInteraction: KhaasPalInteractionStyle;
  badgeEmoji: string;
}

export interface KhaasPalThemeOption {
  id: KhaasPalThemeColorId;
  label: string;
  bgClass: string;
  cardBgHex: string;
  accentHex: string;
  borderHex: string;
  textHex: string;
  badgeClass: string;
}

export interface KhaasPalTemplate {
  id: string;
  category: KhaasPalCategoryId;
  name: string;
  subtitle: string;
  previewHint: string;
  recommendedTheme: KhaasPalThemeColorId;
  recommendedInteraction: KhaasPalInteractionStyle;
  defaultMessage: string;
  decorativeStyle: 'confetti' | 'mandala' | 'floral' | 'lantern' | 'sparkles' | 'polaroid' | 'minimal';
}

export interface KhaasPalInteractionOption {
  id: KhaasPalInteractionStyle;
  title: string;
  description: string;
  availableFor: KhaasPalCategoryId[];
}

export interface KhaasPalInvitation {
  id: string;
  shareCode: string;
  experienceType: KhaasPalExperienceType;
  boxType: 'received' | 'sent' | 'draft';
  category: KhaasPalCategoryId;
  categoryLabel: string;
  templateId: string;
  templateName: string;
  interactionStyle: KhaasPalInteractionStyle;
  themeColor: KhaasPalThemeColorId;
  hostName: string;
  guestName?: string;
  eventTitle: string;
  eventDate: string;
  eventTime?: string;
  venue: string;
  personalMessage: string;
  additionalInfo?: string;
  photoDataUrl?: string;
  photoCaption?: string;
  recipientContact?: string;
  sentChannel?: 'vaanisetu' | 'link' | 'whatsapp' | 'email';
  rsvpStatus: KhaasPalRsvpStatus;
  rsvpRespondedAt?: string;
  openedAt?: string;
  receivedDateLabel: string;
  isPinnedHomeNotification?: boolean;
  isHomeNotificationDismissed?: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface KhaasPalContactSuggestion {
  id: string;
  name: string;
  contactLabel: string;
  source: string;
}

export interface KhaasPalFutureModule {
  id: string;
  type: Exclude<KhaasPalExperienceType, 'invitation'>;
  title: string;
  subtitle: string;
  statusLabel: string;
}

export type ActivityCategory =
  | 'Laundry and Dry Cleaning'
  | 'Repairs and Maintenance'
  | 'Medical Appointments'
  | 'Vehicle Servicing'
  | 'Courier and Parcel Collection'
  | 'Document Collection'
  | 'Shopping and Orders'
  | 'Salon and Personal Services'
  | 'Library and Book Returns'
  | 'Other Activities';

export type ActivityLifecycleStatus =
  | 'pending'
  | 'ready'
  | 'scheduled'
  | 'completed'
  | 'cancelled';

export type ActivityBucket = 'today' | 'upcoming' | 'overdue' | 'completed';

export type ActivitySourceType = 'demo' | 'detected_message' | 'manual';

export type ActivityReminderType =
  | 'advance'
  | 'same_day'
  | 'due_date'
  | 'overdue';

export interface ActivityRecord {
  id: string;
  title: string;
  category: ActivityCategory;
  serviceProvider: string;
  createdDateIso: string;
  scheduledDateIso: string | null;
  scheduledTimeLabel: string | null;
  deadlineIso: string | null;
  requiredAction: string;
  status: ActivityLifecycleStatus;
  notes: string | null;
  sourceType: ActivitySourceType;
  sourceChannel: FinanceSourceChannel | 'Gmail Inbox';
  sourceMessageId?: string | null;
  sourceMessageTitle?: string | null;
  sourceFingerprint: string;
  isDemo: boolean;
  deleted?: boolean;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityReminderRecord {
  id: string;
  activityId: string;
  reminderType: ActivityReminderType;
  title: string;
  category: ActivityCategory;
  serviceProvider: string;
  requiredAction: string;
  targetDateIso: string;
  scheduledTimeLabel: string | null;
  daysRemaining: number;
  dismissKey: string;
  isDemo: boolean;
}


