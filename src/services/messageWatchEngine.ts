import type {
  DeadlineTask,
  LanguageCode,
  MessageCategory,
  MessageWatchAlert,
  MessageWatchEvent,
  MessageWatchPreferences,
  NotificationCombo,
  SoundPreset,
  VaaniMessage,
  VibrationPatternType,
} from '../types/vaani';
import { speakText } from './voiceService';

export const DEFAULT_WATCH_PREFERENCES: MessageWatchPreferences = {
  combination: 'sound_vibration',
  soundEnabled: true,
  soundPreset: 'chime',
  soundVolume: 0.8,
  vibrationEnabled: true,
  vibrationPattern: 'repeated',
  voiceEnabled: true,
  voiceLanguage: 'hinglish',
  voiceSpeed: 1.0,
  voiceVolume: 0.9,
};

export const INITIAL_WATCH_ALERTS: MessageWatchAlert[] = [
  {
    id: 'watch-drcc',
    alertName: 'DRCC Scholarship',
    sender: 'DICC',
    keywords: ['Scholarship', 'Approved', 'Payment Released'],
    description: 'Scholarship approved / Payment released from DICC or DRCC.',
    category: 'Government',
    status: 'active',
    keepMonitoring: false,
    createdAtLabel: '19 Nov 2026',
    notificationCombo: 'sound_vibration',
    matchedMessageIds: [],
  },
  {
    id: 'watch-bank-tx',
    alertName: 'Bank Transaction Confirmation',
    sender: 'SBI',
    keywords: ['Credited', 'Debited', 'Transaction', 'Transfer', 'Confirmed'],
    description: 'Notify immediately when bank credit or debit confirmation arrives.',
    category: 'Banking',
    status: 'active',
    keepMonitoring: true,
    createdAtLabel: '20 Nov 2026',
    notificationCombo: 'sound_voice_vibration',
    matchedMessageIds: [],
  },
  {
    id: 'watch-uni-result',
    alertName: 'University Exam Result',
    sender: 'University',
    keywords: ['Result', 'Examination', 'Marks', 'Declared'],
    description: 'Notify me whenever my university examination result notification arrives.',
    category: 'Other',
    status: 'active',
    keepMonitoring: true,
    createdAtLabel: '21 Nov 2026',
    notificationCombo: 'sound_vibration',
    matchedMessageIds: [],
  },
];

export const COMBO_OPTIONS: Array<{
  id: NotificationCombo;
  label: string;
  labelHi: string;
  shortDesc: string;
}> = [
  {
    id: 'sound_only',
    label: 'Sound Only',
    labelHi: 'केवल आवाज़ (घंटी)',
    shortDesc: 'Plays your selected alert tone',
  },
  {
    id: 'vibration_only',
    label: 'Vibration Only',
    labelHi: 'केवल वाइब्रेशन',
    shortDesc: 'Quiet vibration pattern without sound',
  },
  {
    id: 'voice_only',
    label: 'Voice Announcement Only',
    labelHi: 'केवल बोलकर सूचना',
    shortDesc: 'VaaniSetu speaks when your message arrives',
  },
  {
    id: 'sound_vibration',
    label: 'Sound + Vibration',
    labelHi: 'आवाज़ + वाइब्रेशन',
    shortDesc: 'Chime sound and phone vibration',
  },
  {
    id: 'voice_vibration',
    label: 'Voice + Vibration',
    labelHi: 'बोलकर सूचना + वाइब्रेशन',
    shortDesc: 'Spoken alert with vibration',
  },
  {
    id: 'sound_voice_vibration',
    label: 'Sound + Voice + Vibration',
    labelHi: 'आवाज़ + बोलकर + वाइब्रेशन',
    shortDesc: 'Full alert for critical messages',
  },
];

export const SOUND_PRESETS: Array<{ id: SoundPreset; label: string }> = [
  { id: 'chime', label: 'Warm Chime' },
  { id: 'bell', label: 'Clear Bell' },
  { id: 'alert_tone', label: 'Urgent Alert Tone' },
  { id: 'gentle_ping', label: 'Gentle Ping' },
];

export const VIBRATION_PATTERNS: Array<{
  id: VibrationPatternType;
  label: string;
  pattern: number[];
}> = [
  { id: 'short', label: 'Short Vibration', pattern: [220] },
  { id: 'long', label: 'Long Vibration', pattern: [650] },
  { id: 'repeated', label: 'Repeated Vibration', pattern: [240, 120, 240, 120, 320] },
];

export const VOICE_COMMAND_EXAMPLES: Record<LanguageCode, string[]> = {
  hinglish: [
    'Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna.',
    'Main apne bank se transaction confirmation ka message wait kar raha hoon. Message aate hi mujhe alarm dena.',
    'Hospital se doctor appointment confirm hone par mujhe bolkar batana.',
  ],
  hi: [
    'जब भी मुझे DICC से स्कॉलरशिप के बारे में कोई संदेश आए, मुझे तुरंत सूचित करना।',
    'मैं अपने बैंक से लेन-देन की पुष्टि वाले संदेश का इंतज़ार कर रहा हूँ। संदेश आते ही अलार्म देना।',
    'विश्वविद्यालय से परीक्षा परिणाम की सूचना आने पर मुझे तुरंत बताना।',
  ],
  en: [
    'Whenever I receive a message from my university about examination results, notify me.',
    'When DICC sends a scholarship approved or payment released message, alert me immediately.',
    'Notify me with voice and vibration when my bank sends a transaction confirmation.',
  ],
  mr: [
    'Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna.',
    'Whenever I receive a message from my university about examination results, notify me.',
  ],
  ta: [
    'Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna.',
    'Whenever I receive a message from my university about examination results, notify me.',
  ],
  te: [
    'Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna.',
    'Whenever I receive a message from my university about examination results, notify me.',
  ],
  bn: [
    'Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna.',
    'Whenever I receive a message from my university about examination results, notify me.',
  ],
  gu: [
    'Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna.',
    'Whenever I receive a message from my university about examination results, notify me.',
  ],
  kn: [
    'Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna.',
    'Whenever I receive a message from my university about examination results, notify me.',
  ],
  pa: [
    'Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna.',
    'Whenever I receive a message from my university about examination results, notify me.',
  ],
  ml: [
    'Jab bhi mujhe DICC se scholarship ke regarding koi message aaye, mujhe turant notify karna.',
    'Whenever I receive a message from my university about examination results, notify me.',
  ],
};

export interface SimulatedSmsPreset {
  id: string;
  label: string;
  sender: string;
  title: string;
  category: MessageCategory;
  importance: 'urgent' | 'important' | 'normal';
  body: string;
  simpleHinglish: string;
  simpleHi: string;
  simpleEn: string;
}

export const SIMULATED_SMS_PRESETS: SimulatedSmsPreset[] = [
  {
    id: 'sim-drcc',
    label: 'DICC Scholarship Approved',
    sender: 'DICC Bihar (JD-DICCBH)',
    title: 'DRCC Scholarship Application Approved',
    category: 'Government',
    importance: 'important',
    body: 'Dear Student, your scholarship application under DRCC has been approved. Payment released of Rs. 15,000 will credit within 3 working days. Submit bank passbook verification before 30 Nov 2026.',
    simpleHinglish:
      'Badhai ho! DICC se aapki DRCC scholarship manzoor (approved) ho gayi hai aur ₹15,000 ki payment release ho rahi hai. 30 November se pehle bank passbook verify karwayein.',
    simpleHi:
      'बधाई हो! DICC से आपकी DRCC छात्रवृत्ति स्वीकृत (Approved) हो गई है और ₹15,000 का भुगतान जारी किया गया है। 30 नवंबर से पहले पासबुक सत्यापन कराएं।',
    simpleEn:
      'Good news! Your DRCC scholarship application from DICC has been approved and Rs. 15,000 payment is being released. Verify your bank passbook before 30 Nov 2026.',
  },
  {
    id: 'sim-uni',
    label: 'University Exam Result',
    sender: 'State University Exam Cell (AD-UNIEXM)',
    title: 'University Examination Result Declared',
    category: 'Other',
    importance: 'important',
    body: 'University Notice: Your B.A. Semester 4 examination result has been declared. Marks sheet is available on the student portal. Apply for re-evaluation before 05 Dec 2026 if needed.',
    simpleHinglish:
      'Aapki University ki Semester 4 pariksha ka result aa gaya hai! Aap student portal par apne marks dekh sakte hain. Re-evaluation ki aakhri tareekh 05 December hai.',
    simpleHi:
      'आपके विश्वविद्यालय का सेमेस्टर 4 परीक्षा परिणाम घोषित हो गया है। आप छात्र पोर्टल पर अपने अंक देख सकते हैं।',
    simpleEn:
      'Your University Semester 4 examination result has been declared. Your marks sheet is available on the student portal.',
  },
  {
    id: 'sim-bank',
    label: 'SBI Transaction Confirmation',
    sender: 'State Bank of India (AD-SBIINB)',
    title: 'SBI Transaction Confirmation: Rs. 5,000 Credited',
    category: 'Banking',
    importance: 'important',
    body: 'Dear SBI Customer, your transaction confirmation: A/C X4821 credited by Rs. 5,000.00 via NEFT Transfer on 24-Nov-2026. Available Balance: Rs. 31,600.50. -SBI',
    simpleHinglish:
      'Aapke SBI khate (4821) mein ₹5,000 NEFT se jama hone ki confirmation aa gayi hai. Ab aapka balance ₹31,600.50 hai.',
    simpleHi:
      'आपके SBI खाते (4821) में ₹5,000 जमा होने की पुष्टि हो गई है। अब आपका कुल बैलेंस ₹31,600.50 है।',
    simpleEn:
      'Bank transaction confirmed: Rs. 5,000 has been credited to your SBI account ending 4821. Available balance is Rs. 31,600.50.',
  },
];

export function formatComboLabel(combo: NotificationCombo): string {
  return COMBO_OPTIONS.find((c) => c.id === combo)?.label ?? 'Sound + Vibration';
}

export function playNotificationSound(preset: SoundPreset, volume: number): boolean {
  if (typeof window === 'undefined') return false;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return false;

  try {
    const ctx = new AudioCtx();
    const safeVol = Math.min(1, Math.max(0.05, volume)) * 0.32;
    const now = ctx.currentTime;

    const scheduleTone = (
      freq: number,
      startOffset: number,
      duration: number,
      type: OscillatorType = 'sine'
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(safeVol, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (preset === 'chime') {
      scheduleTone(523.25, 0, 0.24, 'sine');
      scheduleTone(659.25, 0.14, 0.28, 'sine');
      scheduleTone(783.99, 0.28, 0.42, 'sine');
    } else if (preset === 'bell') {
      scheduleTone(880, 0, 0.55, 'triangle');
      scheduleTone(1318.5, 0.02, 0.45, 'sine');
    } else if (preset === 'alert_tone') {
      scheduleTone(740, 0, 0.18, 'triangle');
      scheduleTone(987.77, 0.22, 0.22, 'triangle');
      scheduleTone(987.77, 0.48, 0.25, 'triangle');
    } else {
      scheduleTone(587.33, 0, 0.35, 'sine');
    }

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1400);
    return true;
  } catch {
    return false;
  }
}

export function triggerVibration(patternType: VibrationPatternType): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  const found = VIBRATION_PATTERNS.find((p) => p.id === patternType);
  return navigator.vibrate(found ? found.pattern : [250, 120, 250]);
}

export function buildArrivalAnnouncement(
  alertName: string,
  language: LanguageCode
): string {
  if (language === 'hi') {
    return `नमस्ते! आपका इंतज़ार वाला ${alertName} संदेश आ गया है। क्या आप संदेश सुनना चाहेंगे?`;
  }
  if (language === 'en') {
    return `Good news! Your expected ${alertName} message has arrived. Would you like to hear the message?`;
  }
  return `Namaste! Aapka intezaar wala ${alertName} message aa gaya hai. Kya aap message sunna chahenge?`;
}

export function triggerWatchNotification(
  alert: MessageWatchAlert,
  message: VaaniMessage,
  prefs: MessageWatchPreferences
): string {
  const combo = alert.notificationCombo || prefs.combination;
  const wantsSound =
    combo === 'sound_only' ||
    combo === 'sound_vibration' ||
    combo === 'sound_voice_vibration';
  const wantsVibration =
    combo === 'vibration_only' ||
    combo === 'sound_vibration' ||
    combo === 'voice_vibration' ||
    combo === 'sound_voice_vibration';
  const wantsVoice =
    combo === 'voice_only' ||
    combo === 'voice_vibration' ||
    combo === 'sound_voice_vibration';

  const used: string[] = [];

  if (wantsSound && prefs.soundEnabled) {
    playNotificationSound(prefs.soundPreset, prefs.soundVolume);
    used.push('Sound');
  }
  if (wantsVibration && prefs.vibrationEnabled) {
    triggerVibration(prefs.vibrationPattern);
    used.push('Vibration');
  }
  if (wantsVoice && prefs.voiceEnabled) {
    const announcement = buildArrivalAnnouncement(alert.alertName, prefs.voiceLanguage);
    // Delay voice slightly if a chime is also playing so they don't clash
    const delayMs = wantsSound && prefs.soundEnabled ? 650 : 0;
    window.setTimeout(() => {
      speakText(
        announcement,
        prefs.voiceLanguage,
        prefs.voiceSpeed,
        undefined,
        undefined,
        prefs.voiceVolume
      );
    }, delayMs);
    used.push('Voice');
  }

  // Native Web Notification if already permitted
  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    window.Notification.permission === 'granted'
  ) {
    try {
      new window.Notification(`VaaniSetu: ${alert.alertName}`, {
        body: `${message.sender} — ${message.title}`,
      });
    } catch {
      // Ignore notification errors in restricted iframes
    }
  }

  return used.length > 0 ? used.join(' + ') : 'On-screen Alert';
}

export function doesMessageMatchAlert(
  message: VaaniMessage,
  alert: MessageWatchAlert
): boolean {
  if (alert.status === 'paused') return false;
  if (alert.status === 'received' && !alert.keepMonitoring) return false;
  if (alert.matchedMessageIds.includes(message.id)) return false;

  const senderText = message.sender.toLowerCase();
  const bodyText = `${message.title} ${message.originalText}`.toLowerCase();

  const senderTokens = alert.sender
    .split(/[,/|]/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);

  const keywords = alert.keywords
    .map((k) => k.trim().toLowerCase())
    .filter((k) => k.length >= 2);

  const senderMatched =
    senderTokens.length > 0 &&
    senderTokens.some((tok) => senderText.includes(tok) || bodyText.includes(tok));

  const matchedKeywordsCount = keywords.filter(
    (kw) => bodyText.includes(kw) || senderText.includes(kw)
  ).length;

  if (senderTokens.length > 0 && keywords.length > 0) {
    if (senderMatched && matchedKeywordsCount >= 1) return true;
    // Also allow flexible match if multiple keywords match even when SMS header differs
    if (matchedKeywordsCount >= 2) return true;
    return false;
  }

  if (senderTokens.length > 0) {
    return senderMatched;
  }

  if (keywords.length > 0) {
    return matchedKeywordsCount >= 1;
  }

  return false;
}

export interface ExtractedWatchDraft {
  alertName: string;
  sender: string;
  keywords: string[];
  description: string;
  category: MessageCategory;
  notificationCombo: NotificationCombo;
}

export function localExtractWatchAlertFromCommand(
  command: string,
  defaultCombo: NotificationCombo
): ExtractedWatchDraft {
  const clean = command.trim();
  const lower = clean.toLowerCase();

  let category: MessageCategory = 'Other';
  if (/bank|sbi|hdfc|icici|transaction|upi|paisa|paise|credit|debit/.test(lower)) {
    category = 'Banking';
  } else if (/bill|electricity|bijli|water|recharge/.test(lower)) {
    category = 'Bills';
  } else if (/hospital|doctor|opd|appointment|medicine|clinic/.test(lower)) {
    category = 'Healthcare';
  } else if (/dicc|drcc|scholarship|ration|aadhaar|govt|government|kisan/.test(lower)) {
    category = 'Government';
  }

  let sender = '';
  if (lower.includes('dicc') || lower.includes('drcc')) sender = 'DICC';
  else if (lower.includes('sbi')) sender = 'SBI';
  else if (lower.includes('hdfc')) sender = 'HDFC';
  else if (lower.includes('university') || lower.includes('vishwavidyalaya') || lower.includes('college'))
    sender = 'University';
  else if (lower.includes('hospital') || lower.includes('doctor')) sender = 'Hospital';
  else if (lower.includes('bank')) sender = 'Bank';
  else {
    const fromMatch = clean.match(/(?:from|se)\s+([A-Za-z0-9\s]{2,24})/i);
    if (fromMatch?.[1]) {
      sender = fromMatch[1]
        .replace(/\b(about|regarding|ka|ki|ke|message|update)\b.*/i, '')
        .trim();
    }
  }

  const candidateKeywords: string[] = [];
  const knownTerms = [
    ['scholarship', 'Scholarship'],
    ['approved', 'Approved'],
    ['payment', 'Payment Released'],
    ['transaction', 'Transaction'],
    ['confirmation', 'Confirmation'],
    ['credited', 'Credited'],
    ['debited', 'Debited'],
    ['result', 'Result'],
    ['exam', 'Examination'],
    ['marks', 'Marks'],
    ['appointment', 'Appointment'],
    ['confirmed', 'Confirmed'],
    ['otp', 'OTP'],
    ['status', 'Status'],
    ['bill', 'Bill'],
  ];
  for (const [needle, label] of knownTerms) {
    if (lower.includes(needle) && !candidateKeywords.includes(label)) {
      candidateKeywords.push(label);
    }
  }
  if (lower.includes('scholarship') && !candidateKeywords.includes('Approved')) {
    candidateKeywords.push('Approved', 'Payment Released');
  }
  if (lower.includes('result') && !candidateKeywords.includes('Marks')) {
    candidateKeywords.push('Examination', 'Marks');
  }
  if (candidateKeywords.length === 0) {
    const words = clean
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3 && !['mujhe', 'aaye', 'message', 'notify', 'karna', 'whenever', 'receive', 'waiting'].includes(w.toLowerCase()));
    candidateKeywords.push(...words.slice(0, 3));
  }

  let alertName = 'Expected Message Alert';
  if (lower.includes('drcc') || lower.includes('scholarship')) {
    alertName = 'DRCC Scholarship';
  } else if (lower.includes('result') || lower.includes('exam')) {
    alertName = 'University Result';
  } else if (lower.includes('transaction') || lower.includes('bank')) {
    alertName = 'Bank Transaction Alert';
  } else if (lower.includes('appointment') || lower.includes('hospital')) {
    alertName = 'Hospital Appointment';
  } else if (sender) {
    alertName = `${sender} Message Alert`;
  }

  let notificationCombo = defaultCombo;
  if (lower.includes('alarm') || lower.includes('turant') || lower.includes('immediately')) {
    notificationCombo = lower.includes('bolkar') || lower.includes('voice')
      ? 'sound_voice_vibration'
      : 'sound_vibration';
  } else if (lower.includes('bolkar') || lower.includes('speak') || lower.includes('voice')) {
    notificationCombo = 'voice_vibration';
  }

  return {
    alertName,
    sender: sender || 'Any Sender',
    keywords: candidateKeywords.slice(0, 5),
    description: clean,
    category,
    notificationCombo,
  };
}

export async function extractWatchAlertFromSpeech(
  command: string,
  language: LanguageCode,
  defaultCombo: NotificationCombo
): Promise<ExtractedWatchDraft> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch('/api/message-watch/extract-alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ command, language, defaultCombo }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Partial<ExtractedWatchDraft>;
    if (!data.alertName || !Array.isArray(data.keywords)) {
      throw new Error('Invalid draft');
    }
    return {
      alertName: data.alertName,
      sender: data.sender ?? '',
      keywords: data.keywords,
      description: data.description || command,
      category: data.category || 'Other',
      notificationCombo: data.notificationCombo || defaultCombo,
    };
  } catch {
    return localExtractWatchAlertFromCommand(command, defaultCombo);
  } finally {
    clearTimeout(timeout);
  }
}

export function extractDeadlineFromIncomingMessage(
  msg: VaaniMessage
): DeadlineTask | null {
  const text = `${msg.title} ${msg.originalText}`;
  const dueMatch = text.match(/(?:before|by|due on|due)\s+(\d{1,2}\s+[A-Za-z]{3,9}(?:\s+\d{4})?)/i);
  if (!dueMatch) return null;

  const dateStr = dueMatch[1];
  return {
    id: `dl-watch-${msg.id}`,
    title: msg.title,
    titleHi: msg.simpleExplanation.hi.slice(0, 65),
    deadlineLabel: `Upcoming · Due ${dateStr}`,
    dueCategory: 'upcoming',
    completed: false,
    sourceName: `${msg.sender} (Message Watch)`,
    linkedMessageId: msg.id,
    actionSummary: msg.simpleExplanation.en,
    actionSummaryHi: msg.simpleExplanation.hi,
    isDemo: msg.isDemo,
  };
}

export function buildDemoEventSeed(): MessageWatchEvent[] {
  return [];
}
