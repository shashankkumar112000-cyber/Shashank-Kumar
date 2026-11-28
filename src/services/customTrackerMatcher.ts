import type {
  CustomTracker,
  DeadlineTask,
  LanguageCode,
  PaymentTransaction,
  TrackerTopic,
  VaaniMessage,
} from '../types/vaani';

export interface TopicOption {
  id: TrackerTopic;
  label: string;
  labelHi: string;
  description: string;
}

export const TRACKER_TOPIC_OPTIONS: TopicOption[] = [
  {
    id: 'healthcare',
    label: 'Health & Medicines',
    labelHi: 'सेहत, डॉक्टर और दवाई',
    description: 'Hospital OPD, lab reports, medicine purchases',
  },
  {
    id: 'banking_payments',
    label: 'Payments & Money',
    labelHi: 'पैसे और बैंक लेन-देन',
    description: 'Money received, UPI payments, bank alerts',
  },
  {
    id: 'bills',
    label: 'Bills & Recharges',
    labelHi: 'बिजली, पानी और मोबाइल बिल',
    description: 'Electricity, water, gas, phone bills',
  },
  {
    id: 'shopping_orders',
    label: 'Orders & Shopping',
    labelHi: 'ऑर्डर और खरीदारी',
    description: 'Shop orders, kirana, delivery alerts',
  },
  {
    id: 'government',
    label: 'Government & Schemes',
    labelHi: 'सरकारी योजना और राशन',
    description: 'Ration card, PM-KISAN, Aadhaar updates',
  },
  {
    id: 'travel',
    label: 'Travel & Tickets',
    labelHi: 'यात्रा और टिकट',
    description: 'Train, bus, auto travel bookings',
  },
  {
    id: 'education_exams',
    label: 'Exams & Study',
    labelHi: 'परीक्षा और पढ़ाई',
    description: 'Exam dates, admit cards, college notices',
  },
  {
    id: 'deadlines',
    label: 'Deadlines & Tasks',
    labelHi: 'अंतिम तारीख और काम',
    description: 'Important due dates and reminders',
  },
];

export interface TrackerPreset {
  id: CustomTracker['presetRole'];
  label: string;
  labelHi: string;
  defaultName: string;
  defaultNameHi: string;
  topics: TrackerTopic[];
  keywords: string[];
  description: string;
}

export const TRACKER_PRESETS: TrackerPreset[] = [
  {
    id: 'patient',
    label: 'Patient / Health',
    labelHi: 'मरीज / सेहत ट्रैकर',
    defaultName: 'Meri Sehat & Dawai',
    defaultNameHi: 'मेरी सेहत और दवाई',
    topics: ['healthcare', 'deadlines'],
    keywords: ['doctor', 'hospital', 'opd', 'medicine', 'sugar', 'aushadhi', 'checkup'],
    description: 'Tracks doctor appointments, OPD tokens, and medical purchases',
  },
  {
    id: 'business',
    label: 'Business / Shop',
    labelHi: 'दुकान / व्यापार ट्रैकर',
    defaultName: 'Dukaan & Payments',
    defaultNameHi: 'दुकान और पेमेंट',
    topics: ['banking_payments', 'shopping_orders', 'bills'],
    keywords: ['order', 'payment', 'upi', 'credited', 'debited', 'kirana', 'bill'],
    description: 'Tracks incoming/outgoing payments, shop orders, and utility bills',
  },
  {
    id: 'student',
    label: 'Student / Study',
    labelHi: 'छात्र / परीक्षा ट्रैकर',
    defaultName: 'Exam & Padhai Updates',
    defaultNameHi: 'परीक्षा और पढ़ाई',
    topics: ['education_exams', 'deadlines', 'government'],
    keywords: ['exam', 'admit', 'scholarship', 'college', 'school', 'fee', 'result'],
    description: 'Tracks exam notices, fee deadlines, and study updates',
  },
  {
    id: 'custom',
    label: 'Custom Tracker',
    labelHi: 'अपनी पसंद का ट्रैकर',
    defaultName: 'Mera Khaas Section',
    defaultNameHi: 'मेरा खास सेक्शन',
    topics: ['bills', 'government'],
    keywords: [],
    description: 'Choose any topics and keywords you want to monitor',
  },
];

export interface TrackerEvaluation {
  matchedMessages: VaaniMessage[];
  matchedDeadlines: DeadlineTask[];
  matchedTransactions: PaymentTransaction[];
  totalCount: number;
  summaryText: string;
}

function messageMatchesTopic(msg: VaaniMessage, topic: TrackerTopic): boolean {
  const hay = `${msg.title} ${msg.sender} ${msg.originalText}`.toLowerCase();
  switch (topic) {
    case 'healthcare':
      return msg.category === 'Healthcare' || /doctor|hospital|opd|medicine|health|clinic/.test(hay);
    case 'banking_payments':
      return msg.category === 'Banking' || /credited|debited|upi|sbi|bank|pension/.test(hay);
    case 'bills':
      return msg.category === 'Bills' || /bill|electricity|water|recharge|uppcl|jal/.test(hay);
    case 'government':
      return msg.category === 'Government' || /ration|kisan|aadhaar|govt|nfsa/.test(hay);
    case 'shopping_orders':
      return /order|kirana|booked|delivery|refill|cylinder|store|vastra|shopping/.test(hay);
    case 'travel':
      return /train|bus|irctc|upsrtc|auto|ticket|travel/.test(hay);
    case 'education_exams':
      return /exam|admit|college|school|university|scholarship|study|result/.test(hay);
    case 'deadlines':
      return Boolean(msg.linkedDeadlineId) || /due|last date|before|appointment/.test(hay);
    default:
      return false;
  }
}

function transactionMatchesTopic(tx: PaymentTransaction, topic: TrackerTopic): boolean {
  const hay = `${tx.counterparty} ${tx.purpose} ${tx.rawText}`.toLowerCase();
  switch (topic) {
    case 'healthcare':
      return /medicine|aushadhi|medical|hospital|doctor|clinic/.test(hay);
    case 'banking_payments':
      return true;
    case 'bills':
      return tx.category === 'Bills';
    case 'shopping_orders':
      return tx.category === 'Shopping' || tx.category === 'Food';
    case 'travel':
      return tx.category === 'Travel';
    case 'government':
      return /kisan|dbt|pension/.test(hay);
    case 'education_exams':
      return /fee|college|school|exam|book|study/.test(hay);
    default:
      return false;
  }
}

export function evaluateCustomTracker(
  tracker: CustomTracker,
  messages: VaaniMessage[],
  deadlines: DeadlineTask[],
  transactions: PaymentTransaction[],
  language: LanguageCode
): TrackerEvaluation {
  const cleanKeywords = tracker.keywords
    .map((k) => k.trim().toLowerCase())
    .filter((k) => k.length >= 2);

  const matchedMessages = messages.filter((msg) => {
    const topicHit = tracker.topics.some((t) => messageMatchesTopic(msg, t));
    const hay = `${msg.title} ${msg.sender} ${msg.originalText}`.toLowerCase();
    const keywordHit = cleanKeywords.some((kw) => hay.includes(kw));
    return topicHit || keywordHit;
  });

  const matchedMsgIds = new Set(matchedMessages.map((m) => m.id));

  const matchedDeadlines = deadlines.filter((dl) => {
    if (matchedMsgIds.has(dl.linkedMessageId)) return true;
    if (tracker.topics.includes('deadlines') && !dl.completed) return true;
    const hay = `${dl.title} ${dl.sourceName} ${dl.actionSummary}`.toLowerCase();
    return cleanKeywords.some((kw) => hay.includes(kw));
  });

  const matchedTransactions = transactions.filter((tx) => {
    const topicHit = tracker.topics.some((t) => transactionMatchesTopic(tx, t));
    const hay = `${tx.counterparty} ${tx.purpose} ${tx.rawText}`.toLowerCase();
    const keywordHit = cleanKeywords.some((kw) => hay.includes(kw));
    return topicHit || keywordHit;
  });

  const totalCount =
    matchedMessages.length + matchedDeadlines.length + matchedTransactions.length;

  let summaryText = '';
  if (totalCount === 0) {
    summaryText =
      language === 'hi'
        ? `आपके "${tracker.name}" सेक्शन में अभी कोई मेल खाने वाला संदेश नहीं मिला है। जैसे ही जुड़ा हुआ नया SMS या Gmail संदेश आएगा, वह अपने आप यहाँ दिखेगा।`
        : language === 'en'
          ? `No matching messages found in "${tracker.name}" yet. Whenever a new matching SMS or Gmail message arrives, VaaniSetu will automatically organize it here.`
          : `Aapke "${tracker.name}" section mein abhi koi matching message nahi mila hai. Jaise hi naya matching SMS ya Gmail aayega, woh yahan apne aap dikh jayega.`;
  } else {
    const topMsg = matchedMessages[0];
    const pendingDl = matchedDeadlines.filter((d) => !d.completed);
    if (language === 'hi') {
      const parts = [
        `आपके "${tracker.name}" सेक्शन में ${matchedMessages.length} संदेश, ${pendingDl.length} बाकी तारीखें, और ${matchedTransactions.length} लेन-देन मिले हैं।`,
      ];
      if (topMsg) parts.push(`नया अपडेट: ${topMsg.title}।`);
      summaryText = parts.join(' ');
    } else if (language === 'en') {
      const parts = [
        `Your "${tracker.name}" tracker found ${matchedMessages.length} messages, ${pendingDl.length} upcoming/due deadlines, and ${matchedTransactions.length} transactions.`,
      ];
      if (topMsg) parts.push(`Latest update: ${topMsg.title}.`);
      summaryText = parts.join(' ');
    } else {
      const parts = [
        `Aapke "${tracker.name}" section mein ${matchedMessages.length} messages, ${pendingDl.length} baaki tareekhein, aur ${matchedTransactions.length} transactions mile hain.`,
      ];
      if (topMsg) parts.push(`Sabse naya update: ${topMsg.title}.`);
      summaryText = parts.join(' ');
    }
  }

  return {
    matchedMessages,
    matchedDeadlines,
    matchedTransactions,
    totalCount,
    summaryText,
  };
}
