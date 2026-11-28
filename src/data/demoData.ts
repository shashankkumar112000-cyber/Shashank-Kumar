import type {
  ConversationSession,
  DeadlineTask,
  LanguageCode,
  LanguageOption,
  VaaniMessage,
} from '../types/vaani';

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'hinglish',
    name: 'Hinglish (Hindi + English)',
    nativeName: 'Hinglish · बोलचाल की हिन्दी',
    speechLang: 'hi-IN',
    ttsLang: 'hi-IN',
    samplePrompt: 'Aaj kya important message aaya?',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    speechLang: 'hi-IN',
    ttsLang: 'hi-IN',
    samplePrompt: 'मेरे खाते में पैसे आए या गए?',
  },
  {
    code: 'en',
    name: 'English (Simple)',
    nativeName: 'English',
    speechLang: 'en-IN',
    ttsLang: 'en-IN',
    samplePrompt: 'What important messages arrived today?',
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    speechLang: 'mr-IN',
    ttsLang: 'mr-IN',
    samplePrompt: 'आज कोणता महत्त्वाचा मेसेज आला आहे?',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    speechLang: 'ta-IN',
    ttsLang: 'ta-IN',
    samplePrompt: 'இன்று வந்த முக்கியமான செய்தி என்ன?',
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    speechLang: 'te-IN',
    ttsLang: 'te-IN',
    samplePrompt: 'ఈరోజు వచ్చిన ముఖ్యమైన మెసేజ్ ఏమిటి?',
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    speechLang: 'bn-IN',
    ttsLang: 'bn-IN',
    samplePrompt: 'আজ কী জরুরি মেসেজ এসেছে?',
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    speechLang: 'gu-IN',
    ttsLang: 'gu-IN',
    samplePrompt: 'આજે કયો મહત્વનો મેસેજ આવ્યો છે?',
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    speechLang: 'kn-IN',
    ttsLang: 'kn-IN',
    samplePrompt: 'ಇಂದು ಬಂದ ಮುಖ್ಯ ಸಂದೇಶ ಯಾವುದು?',
  },
  {
    code: 'pa',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    speechLang: 'pa-IN',
    ttsLang: 'pa-IN',
    samplePrompt: 'ਅੱਜ ਕਿਹੜਾ ਜ਼ਰੂਰੀ ਸੁਨੇਹਾ ਆਇਆ ਹੈ?',
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    speechLang: 'ml-IN',
    ttsLang: 'ml-IN',
    samplePrompt: 'ഇന്ന് വന്ന പ്രധാന സന്ദേശം എന്താണ്?',
  },
];

export const EXAMPLE_PROMPTS: Record<LanguageCode, string[]> = {
  hinglish: [
    'Aaj kya important message aaya?',
    'Mere account mein paise aaye ya gaye?',
    'Bijli ka bill aur hospital appointment kab hai?',
  ],
  hi: [
    'आज क्या जरूरी संदेश आया है?',
    'मेरे खाते में पैसे आए या गए?',
    'बिजली का बिल और अस्पताल की तारीख कब है?',
  ],
  en: [
    'What important messages arrived today?',
    'Did money come into or leave my bank account?',
    'When is my electricity bill due and hospital visit?',
  ],
  mr: [
    'आज कोणता महत्त्वाचा मेसेज आला?',
    'माझ्या खात्यात पैसे आले की गेले?',
    'वीज बिल आणि हॉस्पिटलची तारीख कधी आहे?',
  ],
  ta: [
    'இன்று வந்த முக்கியமான செய்தி என்ன?',
    'என் கணக்கில் பணம் வந்ததா அல்லது சென்றதா?',
    'மின்சார கட்டணம் மற்றும் மருத்துவமனை நேரம் எப்போது?',
  ],
  te: [
    'ఈరోజు వచ్చిన ముఖ్యమైన మెసేజ్ ఏమిటి?',
    'నా ఖాతాలో డబ్బులు వచ్చాయా లేదా వెళ్ళాయా?',
    'కరెంట్ బిల్లు మరియు ఆసుపత్రి అపాయింట్మెంట్ ఎప్పుడు?',
  ],
  bn: [
    'আজ কী জরুরি মেসেজ এসেছে?',
    'আমার অ্যাকাউন্টে টাকা এসেছে না খরচ হয়েছে?',
    'বিদ্যুৎ বিল ও হাসপাতালের তারিখ কবে?',
  ],
  gu: [
    'આજે કયો મહત્વનો મેસેજ આવ્યો?',
    'મારા ખાતામાં પૈસા આવ્યા કે ગયા?',
    'વીજળીનું બિલ અને હોસ્પિટલની તારીખ ક્યારે છે?',
  ],
  kn: [
    'ಇಂದು ಬಂದ ಮುಖ್ಯ ಸಂದೇಶ ಯಾವುದು?',
    'ನನ್ನ ಖಾತೆಗೆ ಹಣ ಬಂದಿದೆಯೇ ಅಥವಾ ಹೋಗಿದೆಯೇ?',
    'ವಿದ್ಯುತ್ ಬಿಲ್ ಮತ್ತು ಆಸ್ಪತ್ರೆ ಭೇಟಿ ಯಾವಾಗ?',
  ],
  pa: [
    'ਅੱਜ ਕਿਹੜਾ ਜ਼ਰੂਰੀ ਸੁਨੇਹਾ ਆਇਆ?',
    'ਮੇਰੇ ਖਾਤੇ ਵਿੱਚ ਪੈਸੇ ਆਏ ਜਾਂ ਗਏ?',
    'ਬਿਜਲੀ ਦਾ ਬਿੱਲ ਅਤੇ ਹਸਪਤਾਲ ਦੀ ਤਾਰੀਖ਼ ਕਦੋਂ ਹੈ?',
  ],
  ml: [
    'ഇന്ന് വന്ന പ്രധാന സന്ദേശം എന്താണ്?',
    'എന്റെ അക്കൗണ്ടിൽ പണം വന്നോ പോയോ?',
    'കറന്റ് ബില്ലും ആശുപത്രി അപ്പോയിന്റ്മെന്റും എപ്പോഴാണ്?',
  ],
};

export interface UiCopy {
  greeting: string;
  subtitle: string;
  tapToSpeak: string;
  listeningHint: string;
  typeInstead: string;
  myMessages: string;
  askAnything: string;
  importantUpdates: string;
  deadlines: string;
  moneySummary: string;
  customSpace: string;
  messageWatch: string;
  home: string;
  messages: string;
  updates: string;
  history: string;
  back: string;
  demoBanner: string;
  tryAsking: string;
}

export const UI_COPY: Partial<Record<LanguageCode, UiCopy>> & { en: UiCopy; hi: UiCopy; hinglish: UiCopy } = {
  hinglish: {
    greeting: 'Namaste, main VaaniSetu hoon',
    subtitle: 'Bina padhe ya type kiye, bolkar apne messages, bills aur deadlines samjhein.',
    tapToSpeak: 'Bolkar Poochein',
    listeningHint: 'Mic dabakar Hindi, Hinglish ya apni bhasha mein poochein',
    typeInstead: 'Likhkar Poochein',
    myMessages: 'Mere Messages',
    askAnything: 'Kuch Bhi Poochein',
    importantUpdates: 'Zaroori Updates',
    deadlines: 'Aakhri Tareekh',
    moneySummary: 'Paisa Ka Hisaab',
    customSpace: 'Apna Section Banayein',
    messageWatch: 'Intezaar Wale Messages',
    home: 'Home',
    messages: 'Messages',
    updates: 'Updates',
    history: 'History',
    back: 'Peeche',
    demoBanner: 'Demo Indian messages dikh rahe hain · Live emails ke liye Gmail connect karein',
    tryAsking: 'Yeh sawaal pooch kar dekhein:',
  },
  hi: {
    greeting: 'नमस्ते, मैं वाणीसेतु हूँ',
    subtitle: 'बिना पढ़े या टाइप किए, बोलकर अपने संदेश, बिल और अंतिम तारीख समझें।',
    tapToSpeak: 'बोलकर पूछें',
    listeningHint: 'माइक दबाकर हिंदी या अपनी भाषा में आराम से पूछें',
    typeInstead: 'लिखकर पूछें',
    myMessages: 'मेरे संदेश',
    askAnything: 'कुछ भी पूछें',
    importantUpdates: 'जरूरी सूचनाएँ',
    deadlines: 'अंतिम तारीख',
    moneySummary: 'पैसा का हिसाब',
    customSpace: 'अपना सेक्शन बनाएँ',
    messageWatch: 'इंतज़ार वाले संदेश',
    home: 'होम',
    messages: 'संदेश',
    updates: 'सूचनाएँ',
    history: 'इतिहास',
    back: 'पीछे',
    demoBanner: 'डेमो भारतीय संदेश सक्रिय हैं · असली ईमेल के लिए Gmail जोड़ें',
    tryAsking: 'आप ये सवाल पूछ सकते हैं:',
  },
  en: {
    greeting: 'Namaste, I am VaaniSetu',
    subtitle: 'Understand your bank alerts, bills, appointments, and deadlines simply by speaking.',
    tapToSpeak: 'Tap to Speak',
    listeningHint: 'Press the mic and speak naturally in your own language',
    typeInstead: 'Type Question',
    myMessages: 'My Messages',
    askAnything: 'Ask Anything',
    importantUpdates: 'Important Updates',
    deadlines: 'Deadlines',
    moneySummary: 'Paisa Ka Hisaab',
    customSpace: 'My Custom Space',
    messageWatch: 'Intezaar Wale Messages',
    home: 'Home',
    messages: 'Messages',
    updates: 'Updates',
    history: 'History',
    back: 'Back',
    demoBanner: 'Sample Indian demo messages active · Connect Gmail for real emails',
    tryAsking: 'Try asking:',
  },
};

export function getUiCopy(lang: LanguageCode): UiCopy {
  if (lang === 'hi') return UI_COPY.hi;
  if (lang === 'en') return UI_COPY.en;
  return UI_COPY.hinglish;
}

export const DEMO_MESSAGES: VaaniMessage[] = [
  {
    id: 'msg-irctc-ticket',
    category: 'Other',
    sender: 'IRCTC e-Ticketing (VM-IRCTCS)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 27 Nov 2026 · 8:40 AM',
    isToday: true,
    importance: 'important',
    isDemo: true,
    title: 'IRCTC – Train Ticket Confirmation',
    originalText:
      'IRCTC e-Ticket Confirmed: Your train journey is scheduled for tomorrow. Train: 12951 – Mumbai Rajdhani Express. From: Patna Junction To: Bengaluru. Date: 28 November 2026, Departure: 6:30 PM. Coach: B4, Seat: 24 (Lower Berth). PNR: 4527819630.',
    simpleExplanation: {
      hinglish:
        'Aapka IRCTC train ticket confirm hai. Kal 28 November 2026 ko shaam 6:30 baje Patna Junction se Bengaluru ke liye Train 12951 (Mumbai Rajdhani Express) hai. Coach B4, Seat 24 (Lower Berth), PNR 4527819630.',
      hi: 'आपका IRCTC ट्रेन टिकट कन्फर्म है। कल 28 नवंबर 2026 को शाम 6:30 बजे पटना जंक्शन से बेंगलुरु के लिए ट्रेन 12951 (मुंबई राजधानी एक्सप्रेस) है। कोच B4, सीट 24 (लोअर बर्थ), PNR 4527819630।',
      en: 'Your IRCTC train ticket is confirmed. Your journey on Train 12951 – Mumbai Rajdhani Express from Patna Junction to Bengaluru is tomorrow, 28 November 2026 at 6:30 PM. Coach B4, Seat 24 (Lower Berth), PNR: 4527819630.',
    },
    unread: true,
  },
  {
    id: 'msg-elec',
    category: 'Bills',
    sender: 'UPPCL Bijli Vibhag (VM-UPPCLB)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 19 Nov 2026 · 9:15 AM',
    isToday: true,
    importance: 'urgent',
    isDemo: true,
    title: 'Electricity Bill Rs. 2,140 Due Today',
    originalText:
      'Dear Consumer, your UPPCL Electricity Bill for Acct 88410239 (Meter #M-4419) of Rs. 2,140.00 is DUE TODAY 19-Nov-2026 before 11:59 PM. Pay via UPI/BBPS or nearest Jan Seva Kendra to avoid late fee Rs. 150 and disconnection.',
    simpleExplanation: {
      hinglish:
        'Aaj aapke ghar ka bijli ka bill ₹2,140 bharne ki aakhri tareekh hai (19 November, raat 12 baje se pehle). Agar aaj nahi bhara toh ₹150 late fee lag sakti hai. Aap UPI ya nazdeeki Jan Seva Kendra se jama kar sakte hain.',
      hi: 'आज आपके बिजली का बिल ₹2,140 जमा करने की अंतिम तारीख है (19 नवंबर, रात 12 बजे से पहले)। समय पर न भरने पर ₹150 अतिरिक्त शुल्क लग सकता है। आप UPI या नजदीकी जन सेवा केंद्र से भुगतान कर सकते हैं।',
      en: 'Your electricity bill of Rs. 2,140 is due today, 19 November, before midnight. Paying today avoids a Rs. 150 late fee. You can pay via UPI or at your nearest Jan Seva Kendra.',
    },
    linkedDeadlineId: 'dl-2',
    unread: true,
  },
  {
    id: 'msg-sbi-credit',
    category: 'Banking',
    sender: 'State Bank of India (AD-SBIINB)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 19 Nov 2026 · 10:42 AM',
    isToday: true,
    importance: 'important',
    isDemo: true,
    title: 'Rs. 12,500 Credited (Pension / DBT)',
    originalText:
      'Dear Customer, Your A/C XXXXXX4821 is credited by Rs. 12,500.00 on 19-Nov-2026 towards Monthly Pension / DBT Transfer (Ref: NEFT/SBI0098123). Clear Available Balance: Rs. 28,450.50. -SBI',
    sensitiveSnippet: 'Account ending 4821 · Clear Balance: Rs. 28,450.50',
    simpleExplanation: {
      hinglish:
        'Khushkhabri! Aaj subah 10:42 baje aapke SBI khate (ending 4821) mein ₹12,500 pension/DBT ke aaye hain. Ab aapke khate mein kul ₹28,450.50 jama hain.',
      hi: 'अच्छी खबर! आज सुबह 10:42 बजे आपके SBI खाते (अंतिम अंक 4821) में पेंशन/सरकारी योजना के ₹12,500 आए हैं। अब आपके खाते में कुल ₹28,450.50 उपलब्ध हैं।',
      en: 'Good news: Rs. 12,500 from Pension / DBT was credited to your SBI account ending in 4821 today at 10:42 AM. Your available balance is now Rs. 28,450.50.',
    },
    unread: true,
  },
  {
    id: 'msg-sbi-debit',
    category: 'Banking',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 19 Nov 2026 · 1:20 PM',
    isToday: true,
    importance: 'important',
    isDemo: true,
    title: 'Rs. 1,850 Debited via UPI (Ramesh Kirana)',
    originalText:
      'Dear SBI User, A/c X4821 debited by Rs. 1,850.00 on 19Nov26 transfer to RAMESH KIRANA STORE Ref No 632419820112 via UPI. Available Bal: Rs. 26,600.50. If not done by you, call 1800-11-1109 immediately.',
    sensitiveSnippet: 'Account ending 4821 · Balance after debit: Rs. 26,600.50',
    simpleExplanation: {
      hinglish:
        'Aaj dopahar 1:20 baje aapke SBI khate se ₹1,850 UPI se Ramesh Kirana Store ko gaye hain. Iske baad aapke khate mein ₹26,600.50 bache hain. Agar yeh payment aapne nahi kiya, toh turant 1800-11-1109 par bank ko call karein.',
      hi: 'आज दोपहर 1:20 बजे आपके SBI खाते से ₹1,850 UPI द्वारा रमेश किराना स्टोर को भेजे गए हैं। अब खाते में ₹26,600.50 शेष हैं। यदि यह लेन-देन आपने नहीं किया है, तो तुरंत 1800-11-1109 पर कॉल करें।',
      en: 'Rs. 1,850 was paid from your SBI account via UPI to Ramesh Kirana Store today at 1:20 PM. Your remaining balance is Rs. 26,600.50. If you did not make this payment, call 1800-11-1109 immediately.',
    },
    unread: false,
  },
  {
    id: 'msg-govt-ration',
    category: 'Government',
    sender: 'Food & Civil Supplies Dept (JD-NFSAUP)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 19 Nov 2026 · 8:05 AM',
    isToday: true,
    importance: 'urgent',
    isDemo: true,
    title: 'Ration Card e-KYC Last Date Today',
    originalText:
      'NFSA Alert: Family member Aadhaar e-KYC for Ration Card #214099812 is pending. Please visit your nearest Fair Price Shop (Ration Dealer) or CSC before 5:00 PM today, 19-Nov-2026, with Aadhaar card to continue monthly grain allocation.',
    simpleExplanation: {
      hinglish:
        'Aapke Ration Card ka e-KYC abhi baaki hai. Aaj shaam 5 baje se pehle apna Aadhaar card lekar nazdeeki ration dukan (kota dealer) ya CSC kendra par angutha lagwa lein, taaki har mahine milne wala rashan band na ho.',
      hi: 'आपके राशन कार्ड की e-KYC बाकी है। आज शाम 5 बजे से पहले अपना आधार कार्ड लेकर नजदीकी राशन डीलर या CSC केंद्र पर बायोमेट्रिक सत्यापन करा लें, ताकि आपका मासिक राशन जारी रहे।',
      en: 'Your Ration Card e-KYC is pending. Please visit your ration dealer or CSC center with your Aadhaar card before 5:00 PM today (19 Nov) so your monthly ration supply continues smoothly.',
    },
    linkedDeadlineId: 'dl-3',
    unread: true,
  },
  {
    id: 'msg-hosp',
    category: 'Healthcare',
    sender: 'District Hospital / OPD Desk (VM-MEDOPD)',
    channel: 'Demo Email',
    dateLabel: 'Yesterday, 18 Nov 2026 · 4:30 PM',
    isToday: false,
    importance: 'important',
    isDemo: true,
    title: 'Doctor Appointment: 21 Nov at 9:30 AM',
    originalText:
      'Appointment Confirmed: Patient Shri Hari Prasad Verma. Department: General Medicine & BP Checkup (Dr. R. K. Verma). Date: Saturday, 21-Nov-2026 at 09:30 AM. Room No. 14, Ground Floor, Token #28. Please carry previous prescription and empty-stomach blood sugar report.',
    simpleExplanation: {
      hinglish:
        'Aapki doctor se mulakat (OPD appointment) parso Shanivar, 21 November ko subah 9:30 baje hai. Dr. R. K. Verma Room Number 14 (Ground Floor) mein milenge, Token #28 hai. Purana parcha aur khali pet sugar ki jaanch report saath le jaayein.',
      hi: 'आपकी डॉक्टर से जांच (OPD) 21 नवंबर, शनिवार को सुबह 9:30 बजे है। डॉ. आर. के. वर्मा कमरा नंबर 14 (भूतल) में मिलेंगे, टोकन नंबर 28 है। पुराना पर्चा और खाली पेट शुगर की रिपोर्ट साथ ले जाएं।',
      en: 'Your doctor visit with Dr. R. K. Verma is confirmed for Saturday, 21 November at 9:30 AM in Room 14 (Ground Floor), Token #28. Please bring your previous prescription and fasting blood sugar report.',
    },
    linkedDeadlineId: 'dl-4',
    unread: false,
  },
  {
    id: 'msg-sbi-kyc',
    category: 'Banking',
    sender: 'SBI Pension Seva (care@sbi-pension.example)',
    channel: 'Demo Email',
    dateLabel: '17 Nov 2026 · 11:10 AM',
    isToday: false,
    importance: 'important',
    isDemo: true,
    title: 'Annual Life Certificate (Jeevan Pramaan) Due 30 Nov',
    originalText:
      'Respected Pensioner, Please submit your Annual Digital Life Certificate (Jeevan Pramaan) on or before 30-Nov-2026 at your home SBI branch, CSC centre, or via Doorstep Banking so your December pension is not paused.',
    simpleExplanation: {
      hinglish:
        'Har saal ki tarah aapka Jeevan Pramaan Patra (Life Certificate) 30 November se pehle jama karna zaroori hai. Aap apni SBI branch ya nazdeeki CSC par jaakar karwa sakte hain taaki December ki pension na ruke.',
      hi: 'दिसंबर की पेंशन बिना रुके मिलती रहे, इसके लिए 30 नवंबर से पहले अपना वार्षिक जीवन प्रमाण पत्र (Life Certificate) SBI शाखा या नजदीकी CSC केंद्र में जमा करा दें।',
      en: 'Please submit your Annual Life Certificate (Jeevan Pramaan) by 30 November at your SBI branch or CSC center so your December pension continues without interruption.',
    },
    linkedDeadlineId: 'dl-5',
    unread: false,
  },
  {
    id: 'msg-water',
    category: 'Bills',
    sender: 'Nagar Nigam Jal Sansthan (VM-JALTAX)',
    channel: 'Demo SMS',
    dateLabel: '16 Nov 2026 · 2:00 PM',
    isToday: false,
    importance: 'urgent',
    isDemo: true,
    title: 'Water Bill Rs. 480 Overdue (Due 16 Nov)',
    originalText:
      'Reminder: Water supply bill of Rs. 480 for House #14/B Sector 3 was due on 16-Nov-2026. Please pay at the earliest to clear overdue balance.',
    simpleExplanation: {
      hinglish:
        'Aapka paani ka bill ₹480 bharne ki tareekh 16 November thi jo nikal chuki hai. Kripya jaldi se ₹480 jama kar dein taaki aage koi dikkat na ho.',
      hi: 'आपके पानी का बिल ₹480 जमा करने की तारीख 16 नवंबर थी जो निकल चुकी है। कृपया जल्द ही भुगतान कर दें।',
      en: 'Your municipal water bill of Rs. 480 was due on 16 November and is now overdue. Please pay it soon to avoid penalties.',
    },
    linkedDeadlineId: 'dl-1',
    unread: false,
  },
  {
    id: 'msg-lpg',
    category: 'Other',
    sender: 'Indane Gas Service (AD-INDANE)',
    channel: 'Demo SMS',
    dateLabel: '18 Nov 2026 · 6:15 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'LPG Gas Cylinder Delivery Scheduled (OTP Protected)',
    originalText:
      'Indane Refill #891024 booked for Rs. 853. Delivery expected on 22-Nov-2026. Share Delivery Authentication Code (DAC) 4829 only with the delivery person at the time of receiving the cylinder. Never share OTP over phone calls.',
    sensitiveSnippet: 'Delivery Authentication Code (DAC): 4829',
    hasSensitiveOtpOrPin: true,
    simpleExplanation: {
      hinglish:
        'Aapka Indane gas cylinder (₹853) book ho gaya hai aur 22 November ko ghar aayega. Cylinder haath mein lene ke baad hi delivery wale bhaiya ko 4-digit code batayein — phone call par kisi ko bhi code ya OTP mat batayein.',
      hi: 'आपका इंडेन गैस सिलेंडर (₹853) बुक हो चुका है और 22 नवंबर को डिलीवर होगा। सिलेंडर मिलने पर ही डिलीवरी वाले को सुरक्षा कोड बताएं — फोन कॉल पर किसी को भी OTP न दें।',
      en: 'Your Indane LPG cylinder (Rs. 853) is scheduled for delivery on 22 November. Only share the 4-digit delivery code in person when the cylinder arrives—never over a phone call.',
    },
    linkedDeadlineId: 'dl-6',
    unread: false,
  },
  {
    id: 'msg-pmkisan',
    category: 'Government',
    sender: 'PM-KISAN Portal (AD-PMKISN)',
    channel: 'Demo SMS',
    dateLabel: '14 Nov 2026 · 12:00 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'PM-KISAN Aadhaar Seeding Verified',
    originalText:
      'PM-KISAN Update: Your Aadhaar bank seeding and land record verification are ACTIVE. Next Rs. 2,000 installment will be credited directly via DBT.',
    simpleExplanation: {
      hinglish:
        'Aapka PM-KISAN khata aur Aadhaar link bilkul theek (Active) hai. Agli ₹2,000 ki kisht seedhe aapke bank khate mein aayegi, koi kaam baaki nahi hai.',
      hi: 'आपका पीएम-किसान खाता और आधार लिंक पूरी तरह सक्रिय है। अगली ₹2,000 की किस्त सीधे आपके बैंक खाते में आएगी।',
      en: 'Your PM-KISAN Aadhaar bank seeding is active and verified. Your next Rs. 2,000 installment will arrive directly in your bank account.',
    },
    linkedDeadlineId: 'dl-7',
    unread: false,
  },
];

export const INITIAL_DEADLINES: DeadlineTask[] = [
  {
    id: 'dl-1',
    title: 'Pay Municipal Water Bill (Rs. 480)',
    titleHi: 'पानी का बिल ₹480 जमा करें',
    deadlineLabel: 'Overdue · Was due 16 Nov 2026',
    dueCategory: 'overdue',
    completed: false,
    sourceName: 'Nagar Nigam Jal Sansthan (Demo SMS)',
    linkedMessageId: 'msg-water',
    actionSummary: 'Pay Rs. 480 water bill online or at Nagar Nigam counter.',
    actionSummaryHi: '₹480 का पानी का बिल जल्द जमा करें।',
    amountLabel: '₹480',
    isDemo: true,
  },
  {
    id: 'dl-2',
    title: 'Pay UPPCL Electricity Bill (Rs. 2,140)',
    titleHi: 'बिजली का बिल ₹2,140 आज जमा करें',
    deadlineLabel: 'Due Today · 19 Nov 2026, 11:59 PM',
    dueCategory: 'due_today',
    completed: false,
    sourceName: 'UPPCL Bijli Vibhag (Demo SMS)',
    linkedMessageId: 'msg-elec',
    actionSummary: 'Pay Rs. 2,140 today to avoid Rs. 150 late fee.',
    actionSummaryHi: '₹150 लेट फीस से बचने के लिए आज ₹2,140 बिजली बिल भरें।',
    amountLabel: '₹2,140',
    isDemo: true,
  },
  {
    id: 'dl-3',
    title: 'Complete Ration Card Aadhaar e-KYC',
    titleHi: 'राशन कार्ड की e-KYC आज पूरी कराएँ',
    deadlineLabel: 'Due Today · 19 Nov 2026, 5:00 PM',
    dueCategory: 'due_today',
    completed: false,
    sourceName: 'Food & Civil Supplies Dept (Demo SMS)',
    linkedMessageId: 'msg-govt-ration',
    actionSummary: 'Visit Ration Dealer or CSC with Aadhaar card before 5 PM.',
    actionSummaryHi: 'शाम 5 बजे से पहले आधार कार्ड लेकर राशन डीलर या CSC केंद्र जाएं।',
    isDemo: true,
  },
  {
    id: 'dl-4',
    title: 'Doctor OPD Visit (Dr. R. K. Verma)',
    titleHi: 'अस्पताल में डॉक्टर की जांच (टोकन #28)',
    deadlineLabel: 'Upcoming · 21 Nov 2026, 9:30 AM',
    dueCategory: 'upcoming',
    completed: false,
    sourceName: 'District Hospital OPD (Demo Email)',
    linkedMessageId: 'msg-hosp',
    actionSummary: 'Carry old prescription and fasting blood sugar report to Room 14.',
    actionSummaryHi: 'पुराना पर्चा और शुगर रिपोर्ट लेकर कमरा नं. 14 में 9:30 बजे पहुंचें।',
    isDemo: true,
  },
  {
    id: 'dl-5',
    title: 'Submit SBI Jeevan Pramaan (Life Certificate)',
    titleHi: 'SBI जीवन प्रमाण पत्र जमा करें',
    deadlineLabel: 'Upcoming · Due 30 Nov 2026',
    dueCategory: 'upcoming',
    completed: false,
    sourceName: 'SBI Pension Seva (Demo Email)',
    linkedMessageId: 'msg-sbi-kyc',
    actionSummary: 'Submit digital Life Certificate at SBI branch or CSC before 30 Nov.',
    actionSummaryHi: 'दिसंबर पेंशन के लिए 30 नवंबर से पहले जीवन प्रमाण पत्र जमा करें।',
    isDemo: true,
  },
  {
    id: 'dl-7',
    title: 'Verify PM-KISAN Aadhaar Bank Seeding',
    titleHi: 'PM-KISAN आधार बैंक लिंकिंग जांच',
    deadlineLabel: 'Completed · 14 Nov 2026',
    dueCategory: 'upcoming',
    completed: true,
    completedAtLabel: 'Marked done on 14 Nov 2026',
    sourceName: 'PM-KISAN Portal (Demo SMS)',
    linkedMessageId: 'msg-pmkisan',
    actionSummary: 'Aadhaar seeding confirmed active by PM-KISAN portal.',
    actionSummaryHi: 'पीएम-किसान आधार लिंकिंग सक्रिय और पूर्ण है।',
    isDemo: true,
  },
  {
    id: 'dl-8',
    title: 'Check LIC Premium Payment Receipt',
    titleHi: 'LIC प्रीमियम रसीद की जांच',
    deadlineLabel: 'Completed · 10 Nov 2026',
    dueCategory: 'upcoming',
    completed: true,
    completedAtLabel: 'Marked done on 10 Nov 2026',
    sourceName: 'LIC India (Demo Email)',
    linkedMessageId: 'msg-pmkisan',
    actionSummary: 'Annual premium receipt confirmed and saved.',
    actionSummaryHi: 'वार्षिक एलआईसी प्रीमियम भुगतान की पुष्टि हो चुकी है।',
    amountLabel: '₹4,500',
    isDemo: true,
  },
];

export const INITIAL_CONVERSATIONS: ConversationSession[] = [
  {
    id: 'conv-demo-1',
    title: 'Aaj ka bijli bill aur ration e-KYC',
    language: 'hinglish',
    updatedAtLabel: 'Today · 11:05 AM (Demo Session)',
    isDemo: true,
    turns: [
      {
        id: 't1',
        role: 'user',
        text: 'Aaj kya zaroori kaam karne hain?',
        timestampLabel: '11:04 AM',
      },
      {
        id: 't2',
        role: 'assistant',
        text: 'Aaj 2 zaroori kaam hain: Pehla, aapka ₹2,140 ka UPPCL bijli ka bill aaj raat 12 baje se pehle bharna hai. Doosra, shaam 5 baje se pehle Ration Card ka e-KYC karwana hai.',
        timestampLabel: '11:05 AM',
        referencedMessageIds: ['msg-elec', 'msg-govt-ration'],
      },
    ],
  },
  {
    id: 'conv-demo-2',
    title: 'Hospital appointment details',
    language: 'hi',
    updatedAtLabel: 'Yesterday · 5:10 PM (Demo Session)',
    isDemo: true,
    contextMessageId: 'msg-hosp',
    turns: [
      {
        id: 't3',
        role: 'user',
        text: 'डॉक्टर के पास कब जाना है और क्या ले जाना है?',
        timestampLabel: '5:09 PM',
      },
      {
        id: 't4',
        role: 'assistant',
        text: 'आपकी डॉक्टर से जांच शनिवार 21 नवंबर को सुबह 9:30 बजे कमरा नंबर 14 में है। साथ में पुराना पर्चा और खाली पेट शुगर की रिपोर्ट जरूर ले जाएं।',
        timestampLabel: '5:10 PM',
        referencedMessageIds: ['msg-hosp'],
      },
    ],
  },
];

export interface DemoPaymentSmsRecord {
  id: string;
  dateIso: string;
  dateLabel: string;
  sender: string;
  channel: 'Demo SMS';
  rawText: string;
}

export const DEMO_PAYMENT_SMS: DemoPaymentSmsRecord[] = [
  // THIS WEEK (16 Nov – 22 Nov 2026)
  {
    id: 'pay-sms-shonu',
    dateIso: '2026-11-22',
    dateLabel: '22 Nov 2026 · 11:15 AM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 500.00 on 22Nov26 transfer to SHONU via UPI Ref 632781102945 (Family help). -SBI',
  },
  {
    id: 'pay-sms-biryani-5',
    dateIso: '2026-11-21',
    dateLabel: '21 Nov 2026 · 8:20 PM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 100.00 on 21Nov26 paid to NAWAB BIRYANI HOUSE via UPI (Veg Biryani Parcel). -SBI',
  },
  {
    id: 'pay-sms-auto-1',
    dateIso: '2026-11-20',
    dateLabel: '20 Nov 2026 · 10:05 AM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 120.00 on 20Nov26 paid to RAJU AUTO RICKSHAW via UPI (Hospital travel). -SBI',
  },
  {
    id: 'pay-sms-biryani-4',
    dateIso: '2026-11-18',
    dateLabel: '18 Nov 2026 · 7:45 PM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 100.00 on 18Nov26 paid to NAWAB BIRYANI HOUSE via UPI (Biryani dinner). -SBI',
  },
  {
    id: 'pay-sms-amit-recv',
    dateIso: '2026-11-17',
    dateLabel: '17 Nov 2026 · 9:30 AM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI Customer, A/c X4821 credited by Rs. 3,000.00 on 17Nov26 received from AMIT VERMA via UPI (Monthly household support). -SBI',
  },

  // EARLIER THIS MONTH (Nov 2026)
  {
    id: 'pay-sms-biryani-3',
    dateIso: '2026-11-12',
    dateLabel: '12 Nov 2026 · 8:10 PM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 100.00 on 12Nov26 paid to NAWAB BIRYANI HOUSE via UPI (Biryani plate). -SBI',
  },
  {
    id: 'pay-sms-shop-nov',
    dateIso: '2026-11-10',
    dateLabel: '10 Nov 2026 · 4:30 PM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 650.00 on 10Nov26 paid to GUPTA VASTRA BHANDAR via UPI (Winter shawl shopping). -SBI',
  },
  {
    id: 'pay-sms-biryani-2',
    dateIso: '2026-11-06',
    dateLabel: '06 Nov 2026 · 7:55 PM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 100.00 on 06Nov26 paid to NAWAB BIRYANI HOUSE via UPI (Biryani order). -SBI',
  },
  {
    id: 'pay-sms-recharge',
    dateIso: '2026-11-04',
    dateLabel: '04 Nov 2026 · 12:10 PM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 299.00 on 04Nov26 paid to JIO PREPAID BILL via UPI (Mobile recharge bill). -SBI',
  },
  {
    id: 'pay-sms-biryani-1',
    dateIso: '2026-11-02',
    dateLabel: '02 Nov 2026 · 8:05 PM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 100.00 on 02Nov26 paid to NAWAB BIRYANI HOUSE via UPI (Biryani). -SBI',
  },

  // PAST 6 MONTHS (Jun – Oct 2026)
  {
    id: 'pay-sms-kisan-oct',
    dateIso: '2026-10-15',
    dateLabel: '15 Oct 2026 · 11:00 AM',
    sender: 'State Bank of India (AD-SBIINB)',
    channel: 'Demo SMS',
    rawText:
      'Dear Customer, A/c X4821 credited by Rs. 2,000.00 on 15Oct26 towards PM-KISAN DBT Installment. -SBI',
  },
  {
    id: 'pay-sms-irctc-oct',
    dateIso: '2026-10-08',
    dateLabel: '08 Oct 2026 · 3:15 PM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 480.00 on 08Oct26 paid to IRCTC RAIL TRAVEL via UPI (Train ticket). -SBI',
  },
  {
    id: 'pay-sms-elec-oct',
    dateIso: '2026-10-05',
    dateLabel: '05 Oct 2026 · 10:25 AM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 1,920.00 on 05Oct26 paid to UPPCL ELECTRICITY BILL via UPI. -SBI',
  },
  {
    id: 'pay-sms-med-sep',
    dateIso: '2026-09-19',
    dateLabel: '19 Sep 2026 · 5:40 PM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 750.00 on 19Sep26 paid to JAN AUSHADHI MEDICAL STORE via UPI (Monthly medicines shopping). -SBI',
  },
  {
    id: 'pay-sms-pension-aug',
    dateIso: '2026-08-19',
    dateLabel: '19 Aug 2026 · 10:30 AM',
    sender: 'State Bank of India (AD-SBIINB)',
    channel: 'Demo SMS',
    rawText:
      'Dear Customer, A/c X4821 credited by Rs. 12,500.00 on 19Aug26 towards Monthly Pension / DBT Transfer. -SBI',
  },

  // EARLIER THIS YEAR (Dec 2025 – May 2026)
  {
    id: 'pay-sms-bus-apr',
    dateIso: '2026-04-12',
    dateLabel: '12 Apr 2026 · 7:15 AM',
    sender: 'State Bank of India (AD-SBIUPI)',
    channel: 'Demo SMS',
    rawText:
      'Dear SBI User, A/c X4821 debited by Rs. 360.00 on 12Apr26 paid to UPSRTC BUS TRAVEL via UPI (Village trip ticket). -SBI',
  },
  {
    id: 'pay-sms-pension-feb',
    dateIso: '2026-02-19',
    dateLabel: '19 Feb 2026 · 10:40 AM',
    sender: 'State Bank of India (AD-SBIINB)',
    channel: 'Demo SMS',
    rawText:
      'Dear Customer, A/c X4821 credited by Rs. 12,500.00 on 19Feb26 towards Monthly Pension / DBT Transfer. -SBI',
  },
];

