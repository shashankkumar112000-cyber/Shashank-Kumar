import type {
  KhaasPalCategoryId,
  KhaasPalCategoryMeta,
  KhaasPalContactSuggestion,
  KhaasPalFutureModule,
  KhaasPalInteractionOption,
  KhaasPalInteractionStyle,
  KhaasPalInvitation,
  KhaasPalTemplate,
  KhaasPalThemeOption,
} from '../types/vaani';

export const KHAAS_PAL_CATEGORIES: KhaasPalCategoryMeta[] = [
  {
    id: 'birthday',
    label: 'Birthday Invitation',
    shortLabel: 'Birthdays',
    filterGroup: 'birthdays',
    tagline: 'Joyful surprises, confetti & warm wishes',
    defaultTitle: 'Birthday Celebration',
    defaultTheme: 'lavender_peach',
    defaultInteraction: 'open_envelope',
    badgeEmoji: '🎂',
  },
  {
    id: 'wedding',
    label: 'Wedding Invitation',
    shortLabel: 'Weddings',
    filterGroup: 'weddings',
    tagline: 'Royal gold borders, ceremonial doors & blessings',
    defaultTitle: 'Wedding Celebration',
    defaultTheme: 'royal_gold',
    defaultInteraction: 'elegant_card',
    badgeEmoji: '🪷',
  },
  {
    id: 'engagement',
    label: 'Engagement Invitation',
    shortLabel: 'Engagement',
    filterGroup: 'other',
    tagline: 'Graceful ring ceremony & celebration reveal',
    defaultTitle: 'Engagement Ceremony',
    defaultTheme: 'rose_blush',
    defaultInteraction: 'elegant_card',
    badgeEmoji: '💍',
  },
  {
    id: 'anniversary',
    label: 'Anniversary Invitation',
    shortLabel: 'Anniversaries',
    filterGroup: 'anniversaries',
    tagline: 'Romantic keepsake memories & milestone celebration',
    defaultTitle: 'Anniversary Celebration',
    defaultTheme: 'rose_blush',
    defaultInteraction: 'photo_memory',
    badgeEmoji: '💐',
  },
  {
    id: 'housewarming',
    label: 'Housewarming Invitation',
    shortLabel: 'Housewarming',
    filterGroup: 'housewarming',
    tagline: 'Griha Pravesh warmth, lanterns & new beginnings',
    defaultTitle: 'Griha Pravesh',
    defaultTheme: 'saffron_warm',
    defaultInteraction: 'open_envelope',
    badgeEmoji: '🪔',
  },
  {
    id: 'party',
    label: 'Party Invitation',
    shortLabel: 'Party',
    filterGroup: 'other',
    tagline: 'Upbeat get-togethers, dinners & festive evenings',
    defaultTitle: 'Evening Get-Together',
    defaultTheme: 'midnight_plum',
    defaultInteraction: 'reveal_surprise',
    badgeEmoji: '✨',
  },
  {
    id: 'graduation',
    label: 'Graduation Celebration',
    shortLabel: 'Graduation',
    filterGroup: 'other',
    tagline: 'Milestone achievement & proud family gathering',
    defaultTitle: 'Graduation Celebration',
    defaultTheme: 'emerald_festive',
    defaultInteraction: 'event_countdown',
    badgeEmoji: '🎓',
  },
  {
    id: 'festival',
    label: 'Festival Invitation',
    shortLabel: 'Festival',
    filterGroup: 'other',
    tagline: 'Diwali, Holi, Eid & family festive gatherings',
    defaultTitle: 'Festive Milan & Celebration',
    defaultTheme: 'saffron_warm',
    defaultInteraction: 'reveal_surprise',
    badgeEmoji: '🏮',
  },
  {
    id: 'custom',
    label: 'Custom Invitation',
    shortLabel: 'Custom',
    filterGroup: 'other',
    tagline: 'Create your own heartfelt invitation for any occasion',
    defaultTitle: 'Special Gathering',
    defaultTheme: 'lavender_peach',
    defaultInteraction: 'open_envelope',
    badgeEmoji: '💌',
  },
];

export const KHAAS_PAL_THEMES: KhaasPalThemeOption[] = [
  {
    id: 'lavender_peach',
    label: 'Lavender & Peach',
    bgClass: 'bg-gradient-to-br from-[#F3ECFF] via-[#FFF4EA] to-[#FDF8E8]',
    cardBgHex: '#FAF5FF',
    accentHex: '#7C3AED',
    borderHex: '#DDD6FE',
    textHex: '#2E1065',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-200',
  },
  {
    id: 'royal_gold',
    label: 'Ivory & Royal Gold',
    bgClass: 'bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FFF8EB]',
    cardBgHex: '#FFFDF5',
    accentHex: '#B45309',
    borderHex: '#FCD34D',
    textHex: '#451A03',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
  },
  {
    id: 'rose_blush',
    label: 'Rose Blush & Cream',
    bgClass: 'bg-gradient-to-br from-[#FFF1F2] via-[#FFE4E6] to-[#FFF7ED]',
    cardBgHex: '#FFF5F6',
    accentHex: '#BE123C',
    borderHex: '#FECDD3',
    textHex: '#4C0519',
    badgeClass: 'bg-rose-100 text-rose-950 border-rose-200',
  },
  {
    id: 'saffron_warm',
    label: 'Warm Marigold & Sand',
    bgClass: 'bg-gradient-to-br from-[#FFF7ED] via-[#FFEDD5] to-[#FEF9C3]',
    cardBgHex: '#FFF8F1',
    accentHex: '#C2410C',
    borderHex: '#FED7AA',
    textHex: '#431407',
    badgeClass: 'bg-orange-100 text-orange-950 border-orange-200',
  },
  {
    id: 'emerald_festive',
    label: 'Emerald & Champagne',
    bgClass: 'bg-gradient-to-br from-[#ECFDF5] via-[#F0FDF4] to-[#FEFCE8]',
    cardBgHex: '#F3FCF7',
    accentHex: '#047857',
    borderHex: '#A7F3D0',
    textHex: '#064E3B',
    badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-200',
  },
  {
    id: 'midnight_plum',
    label: 'Plum Dusk & Gold',
    bgClass: 'bg-gradient-to-br from-[#FAF5FF] via-[#F3E8FF] to-[#FFFBEB]',
    cardBgHex: '#F7F0FF',
    accentHex: '#6D28D9',
    borderHex: '#D8B4FE',
    textHex: '#3B0764',
    badgeClass: 'bg-fuchsia-100 text-fuchsia-950 border-fuchsia-200',
  },
];

export const KHAAS_PAL_TEMPLATES: KhaasPalTemplate[] = [
  // Birthday (all 5 named templates from spec)
  {
    id: 'bday-elegant',
    category: 'birthday',
    name: 'Elegant Birthday',
    subtitle: 'Soft serif typography, gold seal & graceful envelope open',
    previewHint: 'Best for milestone birthdays & family dinners',
    recommendedTheme: 'lavender_peach',
    recommendedInteraction: 'open_envelope',
    defaultMessage:
      'Your presence will make my birthday even more special. Join me for an evening full of happiness, laughter and memories!',
    decorativeStyle: 'confetti',
  },
  {
    id: 'bday-colourful',
    category: 'birthday',
    name: 'Colourful Birthday',
    subtitle: 'Playful festive streamers, bright warm accents & confetti burst',
    previewHint: 'Lively energy for friends & kids parties',
    recommendedTheme: 'saffron_warm',
    recommendedInteraction: 'reveal_surprise',
    defaultMessage:
      'Let us celebrate another joyful year together with cake, music, smiles and unforgettable moments!',
    decorativeStyle: 'confetti',
  },
  {
    id: 'bday-minimal',
    category: 'birthday',
    name: 'Minimal Birthday',
    subtitle: 'Clean refined layout with calm countdown & crisp spacing',
    previewHint: 'Modern understated elegance',
    recommendedTheme: 'emerald_festive',
    recommendedInteraction: 'event_countdown',
    defaultMessage:
      'Come raise a toast and spend a relaxed, warm evening celebrating together.',
    decorativeStyle: 'minimal',
  },
  {
    id: 'bday-surprise',
    category: 'birthday',
    name: 'Surprise Birthday',
    subtitle: 'Gift ribbon unwrap that reveals secret venue & time',
    previewHint: 'Creates suspense before showing details',
    recommendedTheme: 'midnight_plum',
    recommendedInteraction: 'reveal_surprise',
    defaultMessage:
      'Shh! We are planning a special surprise evening. Tap to unwrap the celebration details!',
    decorativeStyle: 'sparkles',
  },
  {
    id: 'bday-photo',
    category: 'birthday',
    name: 'Photo Birthday',
    subtitle: 'Framed keepsake snapshot with warm personal note',
    previewHint: 'Ideal when sharing a favorite photo',
    recommendedTheme: 'rose_blush',
    recommendedInteraction: 'photo_memory',
    defaultMessage:
      'Looking back at wonderful memories and excited to make many more with you on my birthday!',
    decorativeStyle: 'polaroid',
  },

  // Wedding
  {
    id: 'wed-royal-mandap',
    category: 'wedding',
    name: 'Royal Ceremonial Fold',
    subtitle: 'Traditional marigold & gold arch gates that part open',
    previewHint: 'Classic Indian wedding elegance',
    recommendedTheme: 'royal_gold',
    recommendedInteraction: 'elegant_card',
    defaultMessage:
      'We warmly invite you to become a part of our new journey. Your presence and blessings will make our celebration unforgettable.',
    decorativeStyle: 'mandala',
  },
  {
    id: 'wed-lotus-ivory',
    category: 'wedding',
    name: 'Ivory Lotus Blessing',
    subtitle: 'Botanical cream card with gold wax seal envelope',
    previewHint: 'Serene daytime ceremony & reception',
    recommendedTheme: 'rose_blush',
    recommendedInteraction: 'open_envelope',
    defaultMessage:
      'With joyous hearts and blessings of elders, we invite you and your family to bless our wedding celebration.',
    decorativeStyle: 'floral',
  },
  {
    id: 'wed-sangeet-countdown',
    category: 'wedding',
    name: 'Sangeet & Baraat Countdown',
    subtitle: 'Live countdown to the auspicious ceremony day',
    previewHint: 'Great for multi-day wedding schedules',
    recommendedTheme: 'saffron_warm',
    recommendedInteraction: 'event_countdown',
    defaultMessage:
      'Mark your calendar for music, dance, rituals, and heartfelt celebration with our entire family!',
    decorativeStyle: 'mandala',
  },

  // Engagement
  {
    id: 'eng-pearl-ring',
    category: 'engagement',
    name: 'Rose & Pearl Engagement',
    subtitle: 'Graceful double-fold reveal with delicate floral frame',
    previewHint: 'Warm & intimate ring ceremony invite',
    recommendedTheme: 'rose_blush',
    recommendedInteraction: 'elegant_card',
    defaultMessage:
      'Two hearts, one promise. Please join us as we exchange rings and celebrate the beginning of forever.',
    decorativeStyle: 'floral',
  },
  {
    id: 'eng-evening-envelope',
    category: 'engagement',
    name: 'Golden Hour Envelope',
    subtitle: 'Peach & lavender keepsake envelope reveal',
    previewHint: 'Modern romantic invitation',
    recommendedTheme: 'lavender_peach',
    recommendedInteraction: 'open_envelope',
    defaultMessage:
      'We would be truly delighted by your presence and warm blessings at our engagement evening.',
    decorativeStyle: 'sparkles',
  },

  // Anniversary
  {
    id: 'anniv-memory-frame',
    category: 'anniversary',
    name: 'Romantic Memory Keepsake',
    subtitle: 'Photo memory unveil celebrating cherished years together',
    previewHint: 'Includes cherished photo reveal frame',
    recommendedTheme: 'rose_blush',
    recommendedInteraction: 'photo_memory',
    defaultMessage:
      'Every year together has been a blessing. Please join us to celebrate love, gratitude and togetherness.',
    decorativeStyle: 'polaroid',
  },
  {
    id: 'anniv-silver-gold',
    category: 'anniversary',
    name: 'Golden Milestone Gala',
    subtitle: 'Regal gold-accented ceremonial card reveal',
    previewHint: 'Ideal for 25th, 50th or family milestone dinners',
    recommendedTheme: 'royal_gold',
    recommendedInteraction: 'elegant_card',
    defaultMessage:
      'Celebrating years of shared smiles and family warmth. Your blessings mean the world to us.',
    decorativeStyle: 'floral',
  },

  // Housewarming
  {
    id: 'house-griha-pravesh',
    category: 'housewarming',
    name: 'Warm Griha Pravesh',
    subtitle: 'Traditional diya & doorway blessing reveal',
    previewHint: 'Warm Indian home-blessing aesthetic',
    recommendedTheme: 'saffron_warm',
    recommendedInteraction: 'open_envelope',
    defaultMessage:
      'We are beginning a beautiful new chapter in our new home. Please join us and bless our family.',
    decorativeStyle: 'lantern',
  },
  {
    id: 'house-garden-brunch',
    category: 'housewarming',
    name: 'New Home Open House',
    subtitle: 'Fresh sage & champagne minimalist card',
    previewHint: 'Relaxed afternoon tea or lunch invite',
    recommendedTheme: 'emerald_festive',
    recommendedInteraction: 'elegant_card',
    defaultMessage:
      'Our doors are open and the chai is brewing! Drop by to see our new place and share a meal with us.',
    decorativeStyle: 'lantern',
  },

  // Party
  {
    id: 'party-evening-soiree',
    category: 'party',
    name: 'Starry Evening Soiree',
    subtitle: 'Surprise curtain reveal with warm gold sparkles',
    previewHint: 'Cocktail evenings, reunions & dinner parties',
    recommendedTheme: 'midnight_plum',
    recommendedInteraction: 'reveal_surprise',
    defaultMessage:
      'Good company, great music, and delicious food await. Join us for a memorable evening together!',
    decorativeStyle: 'sparkles',
  },
  {
    id: 'party-countdown-bash',
    category: 'party',
    name: 'Weekend Countdown Bash',
    subtitle: 'Live timer ticking down to party start',
    previewHint: 'Builds excitement for weekend celebrations',
    recommendedTheme: 'lavender_peach',
    recommendedInteraction: 'event_countdown',
    defaultMessage:
      'The countdown is on! Save the evening and bring your best stories and smiles.',
    decorativeStyle: 'confetti',
  },

  // Graduation
  {
    id: 'grad-proud-milestone',
    category: 'graduation',
    name: 'Cap & Tassel Milestone',
    subtitle: 'Proud celebration envelope with golden seal',
    previewHint: 'Celebrate academic success with family & mentors',
    recommendedTheme: 'emerald_festive',
    recommendedInteraction: 'open_envelope',
    defaultMessage:
      'Years of hard work have led to this proud milestone! Come celebrate this graduation achievement with us.',
    decorativeStyle: 'sparkles',
  },
  {
    id: 'grad-memory-album',
    category: 'graduation',
    name: 'Campus Memory Keepsake',
    subtitle: 'Photo memory reveal honoring the journey',
    previewHint: 'Pair with a convocation photo',
    recommendedTheme: 'royal_gold',
    recommendedInteraction: 'photo_memory',
    defaultMessage:
      'Thank you for cheering me on every step of the way. Let us celebrate this milestone together!',
    decorativeStyle: 'polaroid',
  },

  // Festival
  {
    id: 'fest-diwali-lights',
    category: 'festival',
    name: 'Festive Diya & Lights',
    subtitle: 'Glowing lantern warmth & surprise reveal',
    previewHint: 'Diwali, Navratri, Eid & family milan',
    recommendedTheme: 'saffron_warm',
    recommendedInteraction: 'reveal_surprise',
    defaultMessage:
      'May this auspicious festival bring peace, light, and joy to your home. Join us for festive sweets and togetherness!',
    decorativeStyle: 'lantern',
  },
  {
    id: 'fest-royal-milan',
    category: 'festival',
    name: 'Traditional Milan Card',
    subtitle: 'Gold mandala archway opening gently',
    previewHint: 'Respectful family & community invitations',
    recommendedTheme: 'royal_gold',
    recommendedInteraction: 'elegant_card',
    defaultMessage:
      'With warm festive greetings, we invite you and your family to share joy, music and prasad with us.',
    decorativeStyle: 'mandala',
  },

  // Custom
  {
    id: 'custom-heartfelt-envelope',
    category: 'custom',
    name: 'Heartfelt Keepsake Envelope',
    subtitle: 'Soft lavender & peach signature VaaniSetu experience',
    previewHint: 'Works beautifully for any special occasion',
    recommendedTheme: 'lavender_peach',
    recommendedInteraction: 'open_envelope',
    defaultMessage:
      'You are warmly invited to a special gathering. Your presence will make the day truly memorable!',
    decorativeStyle: 'floral',
  },
  {
    id: 'custom-photo-story',
    category: 'custom',
    name: 'Memory Photo Story',
    subtitle: 'Framed photograph reveal with personal note',
    previewHint: 'Great for baby naming, retirement or farewells',
    recommendedTheme: 'rose_blush',
    recommendedInteraction: 'photo_memory',
    defaultMessage:
      'A special moment deserves to be shared with special people. Hope to see you there!',
    decorativeStyle: 'polaroid',
  },
];

export function getInteractionOptionsForCategory(
  category: KhaasPalCategoryId
): KhaasPalInteractionOption[] {
  const birthdayTitle = category === 'birthday' ? 'Birthday Countdown' : 'Event Countdown';
  const all: KhaasPalInteractionOption[] = [
    {
      id: 'open_envelope',
      title: 'Open an Envelope',
      description: 'Wax-sealed envelope unfolds gracefully to reveal your invitation card.',
      availableFor: ['birthday', 'wedding', 'engagement', 'anniversary', 'housewarming', 'party', 'graduation', 'festival', 'custom'],
    },
    {
      id: 'reveal_surprise',
      title: 'Reveal a Surprise',
      description: 'Ribbon gift reveal with celebratory animation when the guest taps.',
      availableFor: ['birthday', 'party', 'festival', 'engagement', 'custom'],
    },
    {
      id: 'event_countdown',
      title: birthdayTitle,
      description: 'Live countdown clock ticking to your event date alongside the card reveal.',
      availableFor: ['birthday', 'wedding', 'party', 'graduation', 'festival', 'custom'],
    },
    {
      id: 'elegant_card',
      title: 'Elegant Card Reveal',
      description: 'Dual ceremonial doors part open to unveil gold-bordered event details.',
      availableFor: ['wedding', 'engagement', 'anniversary', 'housewarming', 'festival', 'custom'],
    },
    {
      id: 'photo_memory',
      title: 'Photo Memory Reveal',
      description: 'Framed keepsake photo and heartfelt note unfold gently together.',
      availableFor: ['birthday', 'anniversary', 'wedding', 'engagement', 'graduation', 'custom'],
    },
  ];
  return all.filter((opt) => opt.availableFor.includes(category));
}

export const DEMO_KHAAS_PAL_INVITATIONS: KhaasPalInvitation[] = [
  {
    id: 'kp-demo-rahul-birthday',
    shareCode: 'demo-rahul-birthday',
    experienceType: 'invitation',
    boxType: 'received',
    category: 'birthday',
    categoryLabel: 'Birthday Invitation',
    templateId: 'bday-elegant',
    templateName: 'Elegant Birthday',
    interactionStyle: 'open_envelope',
    themeColor: 'lavender_peach',
    hostName: 'Rahul Sharma',
    guestName: 'Dear Friend',
    eventTitle: 'Birthday Celebration',
    eventDate: '2026-12-15',
    eventTime: '6:00 PM',
    venue: 'Jaipur',
    personalMessage:
      'Your presence will make my birthday even more special. Join me for an evening full of happiness, laughter and memories!',
    additionalInfo: 'Dinner & cake cutting at 7:30 PM · Festive casual attire',
    rsvpStatus: 'pending',
    receivedDateLabel: 'Today · 10:15 AM',
    isPinnedHomeNotification: false,
    isDemo: true,
    createdAt: '2026-12-03T04:45:00.000Z',
    updatedAt: '2026-12-03T04:45:00.000Z',
  },
  {
    id: 'kp-demo-amit-priya-wedding',
    shareCode: 'demo-amit-priya-wedding',
    experienceType: 'invitation',
    boxType: 'received',
    category: 'wedding',
    categoryLabel: 'Wedding Invitation',
    templateId: 'wed-royal-mandap',
    templateName: 'Royal Ceremonial Fold',
    interactionStyle: 'elegant_card',
    themeColor: 'royal_gold',
    hostName: 'Amit & Priya',
    guestName: 'Esteemed Family',
    eventTitle: 'Wedding Celebration',
    eventDate: '2026-12-20',
    eventTime: '7:00 PM',
    venue: 'Jaipur, Rajasthan',
    personalMessage:
      'We warmly invite you to become a part of our new journey. Your presence and blessings will make our celebration unforgettable.',
    additionalInfo: 'Baraat Welcome at 7:00 PM · Pheras & Reception Dinner',
    rsvpStatus: 'pending',
    receivedDateLabel: 'Yesterday · 6:30 PM',
    isPinnedHomeNotification: false,
    isDemo: true,
    createdAt: '2026-12-02T13:00:00.000Z',
    updatedAt: '2026-12-02T13:00:00.000Z',
  },
  {
    id: 'kp-demo-ankit-housewarming',
    shareCode: 'demo-ankit-housewarming',
    experienceType: 'invitation',
    boxType: 'received',
    category: 'housewarming',
    categoryLabel: 'Housewarming Invitation',
    templateId: 'house-griha-pravesh',
    templateName: 'Warm Griha Pravesh',
    interactionStyle: 'open_envelope',
    themeColor: 'saffron_warm',
    hostName: 'Ankit Verma',
    guestName: 'Dear Family & Friends',
    eventTitle: 'Griha Pravesh',
    eventDate: '2026-12-25',
    eventTime: '11:00 AM',
    venue: 'Jaipur',
    personalMessage:
      'We are beginning a beautiful new chapter in our new home. Please join us and bless our family.',
    additionalInfo: 'Havan Pooja at 11:00 AM followed by Traditional Lunch',
    rsvpStatus: 'pending',
    receivedDateLabel: '01 Dec 2026',
    isPinnedHomeNotification: false,
    isDemo: true,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'kp-demo-rohan-sneha-anniversary',
    shareCode: 'demo-rohan-sneha-anniversary',
    experienceType: 'invitation',
    boxType: 'received',
    category: 'anniversary',
    categoryLabel: 'Anniversary Invitation',
    templateId: 'anniv-memory-frame',
    templateName: 'Romantic Memory Keepsake',
    interactionStyle: 'photo_memory',
    themeColor: 'rose_blush',
    hostName: 'Rohan & Sneha',
    guestName: 'Dear Loved Ones',
    eventTitle: 'Anniversary Celebration',
    eventDate: '2026-12-28',
    eventTime: '7:30 PM',
    venue: 'Jaipur',
    personalMessage:
      'Five wonderful years of love, laughter, and family warmth. Please join us for a candlelit dinner as we cherish our favorite memories together!',
    photoCaption: 'Rohan & Sneha · 5 Years of Togetherness',
    additionalInfo: 'Memory Toast & Family Dinner at 7:30 PM',
    rsvpStatus: 'pending',
    receivedDateLabel: '30 Nov 2026',
    isPinnedHomeNotification: false,
    isDemo: true,
    createdAt: '2026-11-30T11:30:00.000Z',
    updatedAt: '2026-11-30T11:30:00.000Z',
  },
];

export const DEFAULT_VAANISETU_CONTACTS: KhaasPalContactSuggestion[] = [
  {
    id: 'contact-rahul',
    name: 'Rahul Sharma',
    contactLabel: 'rahul.sharma@example.com',
    source: 'VaaniSetu Contact',
  },
  {
    id: 'contact-priya',
    name: 'Priya & Amit',
    contactLabel: 'priya.family@example.com',
    source: 'VaaniSetu Contact',
  },
  {
    id: 'contact-ankit',
    name: 'Ankit Verma',
    contactLabel: 'ankit.verma@example.com',
    source: 'VaaniSetu Contact',
  },
  {
    id: 'contact-sneha',
    name: 'Sneha Gupta',
    contactLabel: 'sneha.gupta@example.com',
    source: 'VaaniSetu Contact',
  },
];

export const KHAAS_PAL_FUTURE_MODULES: KhaasPalFutureModule[] = [
  {
    id: 'future-greetings',
    type: 'greeting',
    title: 'Interactive Greetings',
    subtitle: 'Send voice-infused festival & blessing wishes that bloom on tap.',
    statusLabel: 'Coming Soon',
  },
  {
    id: 'future-celebrations',
    type: 'celebration',
    title: 'Digital Celebrations',
    subtitle: 'Light virtual diyas, cut celebration cakes & share family moments.',
    statusLabel: 'Coming Soon',
  },
  {
    id: 'future-surprises',
    type: 'surprise_message',
    title: 'Surprise Messages',
    subtitle: 'Time-locked heartfelt notes that unlock on special dates.',
    statusLabel: 'Coming Soon',
  },
  {
    id: 'future-memories',
    type: 'memory',
    title: 'Memory Sharing',
    subtitle: 'Curated photo & voice story albums for loved ones.',
    statusLabel: 'Coming Soon',
  },
];

export function getCategoryMeta(categoryId: KhaasPalCategoryId): KhaasPalCategoryMeta {
  return (
    KHAAS_PAL_CATEGORIES.find((c) => c.id === categoryId) ??
    KHAAS_PAL_CATEGORIES[KHAAS_PAL_CATEGORIES.length - 1]
  );
}

export function getThemeOption(themeId: string): KhaasPalThemeOption {
  return (
    KHAAS_PAL_THEMES.find((t) => t.id === themeId) ?? KHAAS_PAL_THEMES[0]
  );
}

export function getTemplatesForCategory(categoryId: KhaasPalCategoryId): KhaasPalTemplate[] {
  const list = KHAAS_PAL_TEMPLATES.filter((t) => t.category === categoryId);
  return list.length > 0 ? list : KHAAS_PAL_TEMPLATES.filter((t) => t.category === 'custom');
}

export const ALLOWED_INTERACTION_STYLES: ReadonlySet<KhaasPalInteractionStyle> = new Set([
  'open_envelope',
  'reveal_surprise',
  'event_countdown',
  'elegant_card',
  'photo_memory',
]);
