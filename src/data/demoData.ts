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
  {
    id: 'msg-autopay-cloud-reg',
    category: 'Banking',
    sender: 'State Bank of India (AD-SBIMND)',
    channel: 'Demo SMS',
    dateLabel: '25 Nov 2026 · 11:20 AM',
    isToday: false,
    importance: 'important',
    isDemo: true,
    title: 'Cloud Services AutoPay Registered (Up to ₹2,400)',
    originalText:
      'Your AutoPay mandate for Cloud Services has been successfully registered. The maximum amount is ₹2,400. Your next debit is scheduled for 1 December 2026. Frequency: Monthly via SBI UPI AutoPay.',
    simpleExplanation: {
      hinglish:
        'Aapka Cloud Services ke liye Monthly SBI UPI AutoPay mandate register ho gaya hai (adhiktam ₹2,400). Agla automatic payment 1 December 2026 ko scheduled hai.',
      hi: 'आपका Cloud Services के लिए मासिक SBI UPI AutoPay मैंडेट सक्रिय हो गया है (अधिकतम ₹2,400)। अगला स्वतः भुगतान 1 दिसंबर 2026 को तय है।',
      en: 'Your monthly SBI UPI AutoPay mandate for Cloud Services is registered with a maximum limit of ₹2,400. Your next automatic debit is scheduled for 1 December 2026.',
    },
    unread: true,
  },
  {
    id: 'msg-autopay-ott-upcoming',
    category: 'Bills',
    sender: 'UPI AutoPay Alert (AD-UPIAP)',
    channel: 'Demo SMS',
    dateLabel: '28 Nov 2026 · 09:45 AM',
    isToday: false,
    importance: 'important',
    isDemo: true,
    title: 'Upcoming AutoPay: StreamBox OTT (₹299 on 02 Dec)',
    originalText:
      'Upcoming AutoPay alert: ₹299 will be debited for StreamBox OTT on 02 Dec 2026. Monthly mandate via UPI AutoPay (SBI A/c X4821).',
    simpleExplanation: {
      hinglish:
        'StreamBox OTT ke liye ₹299 ka agla AutoPay payment 02 December 2026 ko aapke SBI khate (X4821) se automatically katega.',
      hi: 'StreamBox OTT के लिए ₹299 का आगामी AutoPay भुगतान 02 दिसंबर 2026 को आपके SBI खाते (X4821) से स्वतः कटेगा।',
      en: 'Upcoming AutoPay alert: ₹299 will be automatically debited for StreamBox OTT on 02 December 2026 from your SBI account X4821.',
    },
    unread: true,
  },
  {
    id: 'msg-recharge-jio-confirm',
    category: 'Bills',
    sender: 'JioCare (JD-JIOINF)',
    channel: 'Demo SMS',
    dateLabel: '04 Nov 2026 · 12:11 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Jio Mobile Recharge Confirmed – ₹299',
    originalText:
      'Jio Prepaid Recharge of Rs. 299 for mobile 98XXXXXX21 is successful on 04 Nov 2026. Validity: 28 days. Benefits: 1.5GB/day data and Unlimited calls.',
    simpleExplanation: {
      hinglish:
        'Aapke Jio number 98XXXXXX21 par 04 November 2026 ko ₹299 ka recharge safal raha. Ismein 28 din ki validity, rozana 1.5GB data aur unlimited calls milte hain.',
      hi: 'आपके Jio नंबर 98XXXXXX21 पर 04 नवंबर 2026 को ₹299 का रिचार्ज सफल रहा। इसमें 28 दिन की वैलिडिटी, प्रतिदिन 1.5GB डेटा और अनलिमिटेड कॉल शामिल हैं।',
      en: 'Your ₹299 Jio prepaid recharge for mobile 98XXXXXX21 on 04 November 2026 succeeded, giving 28 days validity with 1.5GB/day data and unlimited calls.',
    },
    unread: false,
  },
  {
    id: 'msg-recharge-jio-expiry',
    category: 'Bills',
    sender: 'JioCare (JD-JIOINF)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 29 Nov 2026 · 09:00 AM',
    isToday: true,
    importance: 'important',
    isDemo: true,
    title: 'Jio Mobile Plan Expiring on 02 Dec 2026',
    originalText:
      'Reminder: Your Jio Prepaid plan of Rs. 299 for mobile 98XXXXXX21 is expiring on 02 Dec 2026. Recharge before expiry to continue 1.5GB/day data and Unlimited calls.',
    simpleExplanation: {
      hinglish:
        'Aapke Jio number 98XXXXXX21 ka ₹299 wala plan 02 December 2026 ko khatam hone wala hai. Calls aur data chalu rakhne ke liye samay par recharge kar lein.',
      hi: 'आपके Jio नंबर 98XXXXXX21 का ₹299 वाला प्लान 02 दिसंबर 2026 को समाप्त होने वाला है। कॉल और डेटा चालू रखने के लिए समय से पहले रिचार्ज करा लें।',
      en: 'Reminder: Your ₹299 Jio prepaid plan for 98XXXXXX21 is expiring on 02 December 2026. Recharge before expiry to keep your calls and data active.',
    },
    unread: true,
  },
  // 16 Additional Realistic Legitimate Sample Messages (#15 to #30)
  {
    id: 'msg-hdfc-fd-maturity',
    category: 'Banking',
    sender: 'HDFC Bank Alerts (AD-HDFCBK)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 29 Nov 2026 · 10:15 AM',
    isToday: true,
    importance: 'important',
    isDemo: true,
    title: 'Fixed Deposit Maturity Notice – Rs. 50,000',
    originalText:
      'HDFC Bank Update: Your Fixed Deposit A/c XXXXX7104 for principal Rs. 50,000 is maturing on 10 Dec 2026. Auto-renewal is enabled for 12 months at 7.10% p.a. Visit branch or NetBanking to modify instructions.',
    sensitiveSnippet: 'FD Account ending 7104 · Principal Rs. 50,000',
    simpleExplanation: {
      hinglish:
        'Aapki HDFC Bank ki ₹50,000 ki FD (ending 7104) 10 December 2026 ko mature ho rahi hai. Yeh apne aap 12 mahine ke liye 7.10% byaj par renew ho jayegi.',
      hi: 'आपकी HDFC बैंक की ₹50,000 की FD (अंतिम अंक 7104) 10 दिसंबर 2026 को पूरी हो रही है। यह स्वतः 12 महीने के लिए 7.10% ब्याज दर पर नवीनीकृत हो जाएगी।',
      en: 'Your HDFC Bank Fixed Deposit of Rs. 50,000 (ending 7104) matures on 10 December 2026 and is set to auto-renew for 12 months at 7.10% interest.',
    },
    unread: true,
  },
  {
    id: 'msg-sbi-otp-login',
    category: 'Banking',
    sender: 'State Bank of India (AD-SBIOTP)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 29 Nov 2026 · 11:05 AM',
    isToday: true,
    importance: 'normal',
    isDemo: true,
    title: 'SBI YONO Verification OTP Alert',
    originalText:
      'State Bank of India: OTP is 739104 for YONO login verification on 29-Nov-2026. Valid for 5 minutes. Do NOT share this OTP with anyone including bank staff.',
    sensitiveSnippet: 'One-Time Password: 739104',
    hasSensitiveOtpOrPin: true,
    simpleExplanation: {
      hinglish:
        'Yeh SBI YONO login ke liye 5 minute ka OTP hai. Kisi bhi anjaan vyakti ya phone call par OTP bilkul na batayein.',
      hi: 'यह SBI YONO लॉगिन के लिए 5 मिनट तक मान्य OTP है। किसी भी अनजान व्यक्ति या फोन कॉल पर OTP बिल्कुल साझा न करें।',
      en: 'This is a 5-minute OTP for your SBI YONO login verification. Never share this code with anyone over phone calls or messages.',
    },
    unread: false,
  },
  {
    id: 'msg-emi-bike-reminder',
    category: 'Banking',
    sender: 'Bajaj Auto Finance (VM-BAJFIN)',
    channel: 'Demo SMS',
    dateLabel: '28 Nov 2026 · 1:40 PM',
    isToday: false,
    importance: 'important',
    isDemo: true,
    title: 'Two-Wheeler Loan EMI Reminder – Rs. 3,420',
    originalText:
      'Reminder from Bajaj Auto Finance: Your monthly EMI #14 of Rs. 3,420.00 for Loan A/c BL-903421 is due on 05 Dec 2026. Please maintain sufficient balance in your linked SBI account to avoid bounce charges.',
    simpleExplanation: {
      hinglish:
        'Aapki bike loan ki ₹3,420 ki 14vi kisht (EMI) 05 December 2026 ko bharni hai. Bounce charge se bachne ke liye khate mein paryapt paise rakhein.',
      hi: 'आपके टू-व्हीलर लोन की ₹3,420 की 14वीं किस्त (EMI) 05 दिसंबर 2026 को देय है। अतिरिक्त शुल्क से बचने के लिए अपने बैंक खाते में पर्याप्त राशि रखें।',
      en: 'Your monthly bike loan EMI of Rs. 3,420 is due on 05 December 2026. Please keep sufficient balance in your linked bank account.',
    },
    unread: false,
  },
  {
    id: 'msg-airtel-fiber-bill',
    category: 'Bills',
    sender: 'Airtel Xstream Fiber (AD-AIRTEL)',
    channel: 'Demo Email',
    dateLabel: '28 Nov 2026 · 9:15 AM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Home Wi-Fi Broadband Bill Generated – Rs. 799',
    originalText:
      'Hello Customer, your Airtel Xstream Fiber Wi-Fi bill for Account #70198245 for Nov 2026 is Rs. 799.00 (including GST). Due Date: 08 Dec 2026. Enjoy unlimited 100 Mbps home internet.',
    simpleExplanation: {
      hinglish:
        'Aapke ghar ke Airtel Wi-Fi broadband ka November mahine ka ₹799 ka bill ban gaya hai. Isse bharne ki aakhri tareekh 08 December 2026 hai.',
      hi: 'आपके घर के Airtel वाई-फाई ब्रॉडबैंड का नवंबर महीने का ₹799 का बिल बन गया है। भुगतान की अंतिम तारीख 08 दिसंबर 2026 है।',
      en: 'Your November Airtel Xstream home Wi-Fi bill of Rs. 799 has been generated and is due by 08 December 2026.',
    },
    unread: false,
  },
  {
    id: 'msg-png-gas-bill',
    category: 'Bills',
    sender: 'IGL Piped Gas (VM-IGLGAS)',
    channel: 'Demo SMS',
    dateLabel: '27 Nov 2026 · 3:25 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Piped Cooking Gas Bill Rs. 620 Generated',
    originalText:
      'IGL Domestic PNG Bill for BP No. 4001928371: Amount Rs. 620.00 for period Oct-Nov 2026. Pay before 12 Dec 2026 via BBPS or IGL Connect app to avoid late surcharge.',
    simpleExplanation: {
      hinglish:
        'IGL piped rasoi gas ka ₹620 ka bill aaya hai. Late charge se bachne ke liye 12 December 2026 se pehle jama kar dein.',
      hi: 'IGL पाइप्ड रसोई गैस का ₹620 का बिल आया है। विलंब शुल्क से बचने के लिए 12 दिसंबर 2026 से पहले भुगतान करें।',
      en: 'Your IGL piped domestic cooking gas bill of Rs. 620 for Oct-Nov is due by 12 December 2026.',
    },
    unread: false,
  },
  {
    id: 'msg-indigo-flight',
    category: 'Other',
    sender: 'IndiGo Airlines (AD-INDIGO)',
    channel: 'Demo Email',
    dateLabel: '27 Nov 2026 · 1:10 PM',
    isToday: false,
    importance: 'important',
    isDemo: true,
    title: 'IndiGo Flight 6E-2145 Check-In Reminder',
    originalText:
      'Web Check-In Open for IndiGo Flight 6E-2145 (Patna PAT to New Delhi DEL) on 03 Dec 2026, Departure 07:45 AM, Terminal 1. PNR: K8M4QX. Reach airport 2 hours before departure with valid Govt Photo ID.',
    simpleExplanation: {
      hinglish:
        'Aapki IndiGo flight 6E-2145 (Patna se Delhi) 03 December 2026 ko subah 7:45 baje hai (PNR: K8M4QX). Web check-in khul gaya hai aur airport 2 ghante pehle Photo ID lekar pahunchein.',
      hi: 'आपकी इंडिगो फ्लाइट 6E-2145 (पटना से दिल्ली) 03 दिसंबर 2026 को सुबह 7:45 बजे है (PNR: K8M4QX)। वेब चेक-इन खुला है और मान्य फोटो आईडी के साथ 2 घंटे पहले एयरपोर्ट पहुंचें।',
      en: 'Web check-in is open for your IndiGo flight 6E-2145 (Patna to New Delhi) on 03 December 2026 at 7:45 AM (PNR: K8M4QX). Arrive 2 hours early with a valid photo ID.',
    },
    unread: true,
  },
  {
    id: 'msg-lab-report-ready',
    category: 'Healthcare',
    sender: 'Dr. Lal PathLabs Desk (VM-LALPATH)',
    channel: 'Demo SMS',
    dateLabel: '26 Nov 2026 · 5:50 PM',
    isToday: false,
    importance: 'important',
    isDemo: true,
    title: 'Blood Test & HbA1c Lab Report Ready',
    originalText:
      'Dear Hari Prasad Verma, your Fasting Blood Sugar & HbA1c lab report (Lab ID #LP-88241) is ready. HbA1c value is 6.4%. Collect printed copy from Sitamarhi Centre or show report to Dr. R. K. Verma on your next visit.',
    simpleExplanation: {
      hinglish:
        'Aapki khoon aur sugar (HbA1c) jaanch ki report taiyar hai. HbA1c 6.4% aaya hai. Sitamarhi lab centre se printed report le sakte hain ya doctor ko dikha sakte hain.',
      hi: 'आपकी ब्लड शुगर और HbA1c जांच रिपोर्ट तैयार है (HbA1c: 6.4%)। आप सीतामढ़ी लैब सेंटर से प्रिंटेड रिपोर्ट ले सकते हैं या डॉक्टर को दिखा सकते हैं।',
      en: 'Your blood sugar and HbA1c lab report (#LP-88241, HbA1c 6.4%) is ready. You can collect the printed copy from the Sitamarhi centre.',
    },
    unread: false,
  },
  {
    id: 'msg-pharmacy-refill',
    category: 'Healthcare',
    sender: 'Jan Aushadhi Kendra (VM-JANAUS)',
    channel: 'Demo SMS',
    dateLabel: '25 Nov 2026 · 10:30 AM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Monthly BP & Sugar Medicine Refill Reminder',
    originalText:
      'Health Care Reminder: Your 30-day supply of Telma-40 and Metformin 500mg prescription is due for refill this week. Visit Jan Aushadhi Kendra Station Road with your doctor prescription.',
    simpleExplanation: {
      hinglish:
        'Aapki rozana ki BP aur sugar ki dawaiyan is hafte khatam hone wali hain. Doctor ka parcha lekar Jan Aushadhi Kendra se nayi dawaiyan le lein.',
      hi: 'आपकी नियमित BP और शुगर की दवाइयां इस सप्ताह समाप्त होने वाली हैं। डॉक्टर का पर्चा लेकर जन औषधि केंद्र से दवाइयां प्राप्त कर लें।',
      en: 'Your 30-day blood pressure and diabetes medicine refill is due this week. Visit Jan Aushadhi Kendra with your doctor prescription.',
    },
    unread: false,
  },
  {
    id: 'msg-uidai-aadhaar-doc',
    category: 'Government',
    sender: 'UIDAI Aadhaar Seva (JD-UIDAIA)',
    channel: 'Demo SMS',
    dateLabel: '24 Nov 2026 · 2:15 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Aadhaar Free Document Update Window Open',
    originalText:
      'UIDAI Notice: Keep your Aadhaar updated. Free online Proof of Identity & Address upload on myaadhaar.uidai.gov.in is available till 14 Jun 2027. No fee for online portal update.',
    simpleExplanation: {
      hinglish:
        'UIDAI ki soochana: Agar aapka Aadhaar 10 saal purana hai, toh myaadhaar portal par 14 June 2027 tak muft mein address aur pehchan patra update kar sakte hain.',
      hi: 'UIDAI की सूचना: आप myaadhaar पोर्टल पर 14 जून 2027 तक अपने आधार कार्ड में पहचान और पते के दस्तावेज निःशुल्क ऑनलाइन अपडेट कर सकते हैं।',
      en: 'UIDAI informs that free online Aadhaar identity and address document updates remain open on myaadhaar.uidai.gov.in until 14 June 2027.',
    },
    unread: false,
  },
  {
    id: 'msg-digilocker-dl',
    category: 'Government',
    sender: 'DigiLocker Alerts (AD-DIGILK)',
    channel: 'Demo Email',
    dateLabel: '23 Nov 2026 · 4:05 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Driving Licence & RC Saved in DigiLocker',
    originalText:
      'DigiLocker Confirmation: Your Vehicle RC (BR-30-XX-4190) and Driving Licence issued by Transport Department Bihar are now synced inside your verified DigiLocker account.',
    simpleExplanation: {
      hinglish:
        'Aapki gaadi ki RC (BR-30-XX-4190) aur Driving Licence ab aapke DigiLocker mein surakshit save ho gaye hain.',
      hi: 'आपकी गाड़ी की RC (BR-30-XX-4190) और ड्राइविंग लाइसेंस अब आपके डिजीलॉकर खाते में सुरक्षित रूप से उपलब्ध हैं।',
      en: 'Your Bihar Transport Driving Licence and Vehicle RC (BR-30-XX-4190) are now synced in your verified DigiLocker account.',
    },
    unread: false,
  },
  {
    id: 'msg-cbse-admit-card',
    category: 'Other',
    sender: 'DAV Public School Portal (VM-DAVSCH)',
    channel: 'Demo Email',
    dateLabel: '22 Nov 2026 · 12:20 PM',
    isToday: false,
    importance: 'important',
    isDemo: true,
    title: 'Pre-Board Exam Timetable & Admit Card Notice',
    originalText:
      'Dear Parent, CBSE Class 10 Pre-Board examinations begin on 09 Dec 2026 at 09:30 AM. Students can collect signed Admit Cards from the school office between 10:00 AM and 1:00 PM on working days.',
    simpleExplanation: {
      hinglish:
        'School ki soochana: Class 10 ke Pre-Board exam 09 December 2026 ko subah 9:30 baje se shuru honge. Admit Card school office se subah 10 se 1 baje ke beech le sakte hain.',
      hi: 'विद्यालय सूचना: कक्षा 10 की प्री-बोर्ड परीक्षाएं 09 दिसंबर 2026 को सुबह 9:30 बजे से शुरू होंगी। छात्र सुबह 10 से 1 बजे के बीच स्कूल कार्यालय से प्रवेश पत्र प्राप्त कर सकते हैं।',
      en: 'School update: CBSE Class 10 Pre-Board exams start on 09 December 2026 at 9:30 AM. Collect signed Admit Cards from the school office between 10 AM and 1 PM.',
    },
    unread: false,
  },
  {
    id: 'msg-amazon-parcel-otp',
    category: 'Other',
    sender: 'Amazon.in Shipping (AD-AMZNIN)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 29 Nov 2026 · 8:20 AM',
    isToday: true,
    importance: 'normal',
    isDemo: true,
    title: 'Amazon Parcel Out for Delivery (OTP Protected)',
    originalText:
      'Out for Delivery: Your Amazon.in order #404-9182736 (Prestige Electric Kettle) will arrive today between 11 AM - 3 PM. Share delivery OTP 5192 with the associate only upon receiving the package.',
    sensitiveSnippet: 'Delivery OTP: 5192',
    hasSensitiveOtpOrPin: true,
    simpleExplanation: {
      hinglish:
        'Aapka Amazon parcel (Prestige Electric Kettle) aaj subah 11 se dopahar 3 baje ke beech aayega. Samaan haath mein lene ke baad hi delivery bhaiya ko 4-digit OTP dein.',
      hi: 'आपका Amazon पार्सल (इलेक्ट्रिक केटल) आज सुबह 11 से दोपहर 3 बजे के बीच पहुंचेगा। सामान मिलने के बाद ही डिलीवरी कर्मी को 4 अंकों का OTP बताएं।',
      en: 'Your Amazon order (Prestige Electric Kettle) is out for delivery today between 11 AM and 3 PM. Share the delivery OTP only when the package is handed to you.',
    },
    unread: true,
  },
  {
    id: 'msg-bluedart-courier',
    category: 'Other',
    sender: 'BlueDart Express (JD-BLUDRT)',
    channel: 'Demo SMS',
    dateLabel: '21 Nov 2026 · 3:45 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'BlueDart Document Parcel Arrived at Hub',
    originalText:
      'BlueDart AWB #7712904381 containing Bank Cheque Book & Passbook has arrived at Sitamarhi Hub and is scheduled for doorstep delivery tomorrow.',
    simpleExplanation: {
      hinglish:
        'Aapki nayi bank cheque book aur passbook BlueDart courier se Sitamarhi hub pahunch gayi hai aur kal ghar par deliver hogi.',
      hi: 'आपकी बैंक चेक बुक और पासबुक BlueDart कूरियर द्वारा सीतामढ़ी हब पहुंच गई है और कल घर पर डिलीवर होगी।',
      en: 'Your BlueDart parcel containing your bank cheque book and passbook has reached the Sitamarhi hub and is scheduled for delivery tomorrow.',
    },
    unread: false,
  },
  {
    id: 'msg-family-society',
    category: 'Other',
    sender: 'Rohan Sharma (Family)',
    channel: 'Demo SMS',
    dateLabel: '20 Nov 2026 · 7:15 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Papa Train Timing & Sitamarhi Home Visit',
    originalText:
      'Namaste Papa, main aur Sunita Friday shaam ko Sitamarhi aa rahe hain. Mummy ke liye Sitamarhi market se garm shawl aur medicine le kar aayenge. Dinner ghar par hi karenge.',
    simpleExplanation: {
      hinglish:
        'Rohan ne likha hai ki woh aur Sunita Friday shaam ko Sitamarhi ghar aa rahe hain aur Mummy ke liye garm shawl aur dawaiyan saath laayenge.',
      hi: 'रोहन ने संदेश भेजा है कि वे और सुनीता शुक्रवार शाम को सीतामढ़ी घर आ रहे हैं और माँ के लिए गर्म शॉल व दवाइयां साथ लाएंगे।',
      en: 'Rohan wrote that he and Sunita are coming to Sitamarhi on Friday evening and will bring a warm shawl and medicines for Maa.',
    },
    unread: false,
  },
  {
    id: 'msg-fabindia-promo',
    category: 'Other',
    sender: 'Fabindia Store Club (AD-FABIND)',
    channel: 'Demo Email',
    dateLabel: '18 Nov 2026 · 11:30 AM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Fabindia Winter Woollen Ethnic Preview',
    originalText:
      'Member Update from Fabindia: Explore handwoven winter kurtas and stoles at your nearest store or on www.fabindia.com. Existing loyalty members enjoy 10% member privilege this weekend.',
    simpleExplanation: {
      hinglish:
        'Fabindia member update: Is weekend sardi ke kapdon aur shawl par loyalty members ke liye 10% vishesh chhoot uplabdh hai.',
      hi: 'Fabindia सदस्य अपडेट: इस सप्ताहांत सर्दी के कपड़ों और शॉल पर लॉयल्टी सदस्यों के लिए 10% विशेष छूट उपलब्ध है।',
      en: 'Fabindia member preview: Loyalty members get a 10% store privilege on handwoven winter kurtas and stoles this weekend.',
    },
    unread: false,
  },
  {
    id: 'msg-bigbasket-grocery',
    category: 'Other',
    sender: 'BigBasket Daily (VM-BIGBSK)',
    channel: 'Demo SMS',
    dateLabel: '17 Nov 2026 · 8:40 AM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Morning Milk & Atta Subscription Active',
    originalText:
      'BigBasket Update: Your morning delivery slot (6:30 AM - 7:30 AM) for Amul Toned Milk 1L is active for tomorrow. Modify or pause anytime before 10:00 PM tonight in the BigBasket app.',
    simpleExplanation: {
      hinglish:
        'BigBasket ki subah 6:30 se 7:30 baje wali doodh ki delivery kal ke liye active hai. Koi badlav karna ho toh aaj raat 10 baje se pehle app mein kar sakte hain.',
      hi: 'BigBasket की सुबह 6:30 से 7:30 बजे की दूध की डिलीवरी कल के लिए सक्रिय है। बदलाव के लिए आज रात 10 बजे से पहले ऐप में अपडेट करें।',
      en: 'Your BigBasket morning milk delivery slot (6:30–7:30 AM) is active for tomorrow. You can pause or edit before 10:00 PM tonight.',
    },
    unread: false,
  },
  // 10 Realistic Spam Messages Automatically Caught by spamClassifier (#31 to #40)
  {
    id: 'msg-spam-kbc-lottery',
    category: 'Other',
    sender: 'KBC Official Desk (+91-9000011223)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 29 Nov 2026 · 9:40 AM',
    isToday: true,
    importance: 'normal',
    isDemo: true,
    title: 'Congratulations! Won Rs. 25 Lakh KBC Lottery',
    originalText:
      'CONGRATULATIONS! You have won Rs. 25,00,000 cash in KBC Winner Lucky Draw 2026! Claim your bumper prize immediately on WhatsApp 9000011223 and pay Rs. 2,500 processing charge.',
    simpleExplanation: {
      hinglish:
        'Yeh ek nakli lottery spam message hai jo KBC ke naam par ₹25 lakh jeetne ka jhootha daawa karke ₹2,500 maang raha hai. Is par bilkul bharosa na karein.',
      hi: 'यह एक नकली लॉटरी स्पैम संदेश है जो KBC के नाम पर ₹25 लाख जीतने का झूठा दावा कर रहा है। ऐसे किसी नंबर पर पैसे न भेजें।',
      en: 'This is a fake KBC lottery scam claiming you won Rs. 25 lakh and asking for a processing fee. Do not reply or send money.',
    },
    unread: false,
  },
  {
    id: 'msg-spam-fake-sbi-kyc',
    category: 'Banking',
    sender: 'SBIKYC-Alert (VM-992104)',
    channel: 'Demo SMS',
    dateLabel: 'Today, 29 Nov 2026 · 7:55 AM',
    isToday: true,
    importance: 'normal',
    isDemo: true,
    title: 'URGENT: Your Bank Account Blocked Today',
    originalText:
      'Dear User, your bank KYC & PAN expired! Account will be suspended within 2 hours. Click here immediately http://bit.ly/sbi-kyc-verify-now to verify now and avoid permanent block.',
    simpleExplanation: {
      hinglish:
        'Savdhaan! Yeh ek nakli bank KYC phishing link hai. Bank kabhi bhi bit.ly link bhejkar KYC update karne ko nahi kehta. Is link par click na karein.',
      hi: 'सावधान! यह एक नकली बैंक KYC फ़िशिंग संदेश है। बैंक कभी भी bit.ly जैसे छोटे लिंक भेजकर खाता बंद करने की धमकी नहीं देता।',
      en: 'Warning: This is a fake KYC phishing scam using a shortened bit.ly link to steal bank details. Never click suspicious links.',
    },
    unread: false,
  },
  {
    id: 'msg-spam-electricity-scam',
    category: 'Bills',
    sender: 'Power Dept Officer (+91-8112233445)',
    channel: 'Demo SMS',
    dateLabel: '28 Nov 2026 · 8:30 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Electricity Connection Disconnected Tonight',
    originalText:
      'Dear Consumer, your electricity connection will be disconnected tonight at 9:30 PM because your last month bill was not updated. Immediately contact officer on WhatsApp 8112233445.',
    simpleExplanation: {
      hinglish:
        'Yeh ek aam bijli bill fraud message hai. Bijli vibhag kabhi kisi personal WhatsApp number par call karne ko nahi kehta. Is number par phone na karein.',
      hi: 'यह बिजली कटौती का झूठा फ्रॉड संदेश है। बिजली विभाग कभी भी किसी निजी मोबाइल/व्हाट्सएप नंबर पर संपर्क करने को नहीं कहता।',
      en: 'This is a common electricity disconnection scam asking you to contact a private WhatsApp mobile number. Ignore and do not call.',
    },
    unread: false,
  },
  {
    id: 'msg-spam-crypto-vip',
    category: 'Other',
    sender: 'StockTrade VIP (+91-7700112233)',
    channel: 'Demo SMS',
    dateLabel: '27 Nov 2026 · 4:10 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Guaranteed 300% Return Crypto & Stock Tips',
    originalText:
      'Earn guaranteed 300% return in 7 days! Double your money with risk-free crypto and Nifty trading calls. Join our VIP WhatsApp group now before slots fill up!',
    simpleExplanation: {
      hinglish:
        'Yeh ek dhokhadhadi wali investment scheme hai jo 7 din mein paise dugne aur 300% guaranteed munafe ka jhootha wada kar rahi hai.',
      hi: 'यह एक संदिग्ध निवेश स्पैम है जो 7 दिन में पैसे दोगुने और 300% पक्के मुनाफे का झूठा वादा कर रहा है।',
      en: 'This is a deceptive investment scam promising guaranteed 300% returns and risk-free crypto profits via a WhatsApp group.',
    },
    unread: false,
  },
  {
    id: 'msg-spam-instant-loan',
    category: 'Banking',
    sender: 'QuickCash Loan (AD-QCKLON)',
    channel: 'Demo SMS',
    dateLabel: '26 Nov 2026 · 1:05 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Pre-Approved Instant Loan Rs. 5 Lakh Zero CIBIL',
    originalText:
      'Pre-approved instant loan up to Rs. 5,00,000 with zero CIBIL check and no documents in 3 minutes! Download APK link: https://quick-loan-fast.top/apply',
    simpleExplanation: {
      hinglish:
        'Bina CIBIL ya kagaz ke 3 minute mein ₹5 lakh loan dene wale aise anjaan app links khatarnak ho sakte hain. Inhein download na karein.',
      hi: 'बिना दस्तावेज या CIBIL जांच के तुरंत ₹5 लाख लोन देने वाले अनजान लिंक असुरक्षित हो सकते हैं। ऐसे लिंक पर क्लिक न करें।',
      en: 'This is an unsolicited instant loan spam message offering Rs. 5 lakh with zero CIBIL check through a suspicious external link.',
    },
    unread: false,
  },
  {
    id: 'msg-spam-tax-refund',
    category: 'Government',
    sender: 'IT-Refund Alert (noreply@tax-claim.icu)',
    channel: 'Demo Email',
    dateLabel: '25 Nov 2026 · 6:45 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Claim Your Income Tax Refund Rs. 14,890 Now',
    originalText:
      'Income Tax Refund of Rs. 14,890 is approved for your PAN. Claim your refund today by submitting ATM card & bank PIN at https://tinyurl.com/it-refund-claim-99',
    simpleExplanation: {
      hinglish:
        'Savdhaan! Income Tax vibhag kabhi ATM card ya bank PIN nahi maangta. Yeh nakli tax refund phishing message hai.',
      hi: 'सावधान! आयकर विभाग कभी भी रिफंड के लिए ATM कार्ड या बैंक पिन नहीं मांगता। यह नकली फ़िशिंग ईमेल है।',
      en: 'Phishing alert: The Income Tax department never asks for bank PINs or ATM details via tinyurl links to release refunds.',
    },
    unread: false,
  },
  {
    id: 'msg-spam-rummy-casino',
    category: 'Other',
    sender: 'RoyalWin Games (AD-RYLWIN)',
    channel: 'Demo SMS',
    dateLabel: '24 Nov 2026 · 10:50 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Claim Rs. 10,000 Online Casino & Rummy Bonus',
    originalText:
      'Play & Win Real Cash! Get Rs. 10,000 online casino jackpot and rummy circle bonus waiting in your account. Deposit Rs. 100 now at https://royalwin-play.win/bonus',
    simpleExplanation: {
      hinglish:
        'Yeh online betting aur casino ka promotional spam message hai jo ₹10,000 bonus ka laalach dekar paise lagane ko keh raha hai.',
      hi: 'यह ऑनलाइन सट्टेबाजी और कैसीनो का स्पैम संदेश है जो ₹10,000 बोनस का लालच दे रहा है।',
      en: 'This is an unsolicited online betting and casino bonus spam message.',
    },
    unread: false,
  },
  {
    id: 'msg-spam-customs-parcel',
    category: 'Other',
    sender: 'Intl Customs Desk (+91-9811009988)',
    channel: 'Demo SMS',
    dateLabel: '23 Nov 2026 · 11:20 AM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'International Parcel Held by Customs',
    originalText:
      'URGENT: Your international courier parcel held at Delhi Customs due to unpaid duty. Pay Rs. 1,999 to release immediately via http://bit.ly/customs-pay-hold or face police action.',
    simpleExplanation: {
      hinglish:
        'Yeh ek nakli parcel aur customs fraud message hai jo dara kar ₹1,999 maang raha hai. Is par bilkul dhyan na dein.',
      hi: 'यह कस्टम पार्सल के नाम पर डराकर पैसे ऐंठने वाला फ्रॉड संदेश है। इसमें दिए लिंक को न खोलें।',
      en: 'This is a fake customs parcel-hold extortion scam demanding Rs. 1,999 via a shortened link.',
    },
    unread: false,
  },
  {
    id: 'msg-spam-wfh-job',
    category: 'Other',
    sender: 'HR Global Recruit (+91-7890011224)',
    channel: 'Demo SMS',
    dateLabel: '21 Nov 2026 · 2:30 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Earn Rs. 5,000 Daily Liking Videos From Home',
    originalText:
      'Part-time job alert! Earn Rs. 5,000 daily per day from home liking videos on YouTube & Instagram. No experience needed. Join our Telegram channel https://t.ly/wfh-cash-5000',
    simpleExplanation: {
      hinglish:
        'Yeh nakli work-from-home task scam hai jo video like karne ke badle rozana ₹5,000 kamane ka jhootha wada kar raha hai.',
      hi: 'यह नकली वर्क-फ्रॉम-होम जॉब स्कैम है जो वीडियो लाइक करने के बदले रोजाना ₹5,000 कमाने का झूठा लालच देता है।',
      en: 'This is a task-job scam offering Rs. 5,000 per day for liking videos via a shortened Telegram invite link.',
    },
    unread: false,
  },
  {
    id: 'msg-spam-vip-telemarketing',
    category: 'Other',
    sender: 'RewardClub Promo (DM-CLUB99)',
    channel: 'Demo SMS',
    dateLabel: '19 Nov 2026 · 5:15 PM',
    isToday: false,
    importance: 'normal',
    isDemo: true,
    title: 'Act Fast! Free Holiday Voucher Worth Rs. 45,000',
    originalText:
      'ACT FAST! Limited slots! Claim your free holiday voucher worth Rs. 45,000 and exclusive VIP card expires in 10 minutes! Tap https://club-deals.vip/claim before tonight.',
    simpleExplanation: {
      hinglish:
        'Yeh ek anchaaha promotional marketing spam hai jo 10 minute mein khatam hone wale free holiday voucher ka laalach de raha hai.',
      hi: 'यह एक अवांछित प्रचार संदेश है जो मुफ़्त हॉलिडे वाउचर का लालच देकर तुरंत लिंक खोलने को कह रहा है।',
      en: 'This is an unsolicited high-pressure promotional spam message advertising an expiring free holiday voucher.',
    },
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

  // AUTOPAY & MOBILE RECHARGE HISTORICAL DEMO SMS RECORDS
  // (Primary Cloud Services AutoPay, StreamBox OTT, and Jio Recharge alerts live directly in DEMO_MESSAGES)
  {
    id: 'pay-sms-autopay-news-paid',
    dateIso: '2026-11-24',
    dateLabel: '24 Nov 2026 · 08:15 AM',
    sender: 'State Bank of India (AD-SBIMND)',
    channel: 'Demo SMS',
    rawText:
      'AutoPay payment of ₹149 for Daily News Digest completed successfully on 24 Nov 2026. Monthly mandate via SBI UPI AutoPay.',
  },
  {
    id: 'pay-sms-autopay-fit-cancelled',
    dateIso: '2026-11-23',
    dateLabel: '23 Nov 2026 · 04:10 PM',
    sender: 'State Bank of India (AD-SBIMND)',
    channel: 'Demo SMS',
    rawText:
      'Your AutoPay mandate for FitLife App (₹499 Monthly) has been cancelled on 23 Nov 2026 as requested. No future debits will occur.',
  },
  {
    id: 'pay-sms-recharge-airtel-oct',
    dateIso: '2026-10-05',
    dateLabel: '05 Oct 2026 · 06:30 PM',
    sender: 'Airtel (AD-AIRTEL)',
    channel: 'Demo SMS',
    rawText:
      'Airtel Prepaid recharge of Rs. 349 for number 94XXXXXX12 successful on 05 Oct 2026. Plan validity: 28 days, 2GB/day data and Unlimited calls.',
  },
];

export const DEMO_CASHBACK_OFFER_MESSAGES: DemoPaymentSmsRecord[] = [
  {
    id: 'offer-sms-paytm-recharge',
    dateIso: '2026-11-28',
    dateLabel: '28 Nov 2026 · 10:15 AM',
    sender: 'Paytm Offers (AD-PAYTMO)',
    channel: 'Demo SMS',
    rawText:
      'Recharge your mobile through Paytm and get ₹10 cashback on your next eligible transaction. Min transaction ₹199. Valid until 05 Dec 2026. T&C apply: Valid once per user on UPI mobile recharge.',
  },
  {
    id: 'offer-sms-phonepe-myntra',
    dateIso: '2026-11-28',
    dateLabel: '28 Nov 2026 · 02:40 PM',
    sender: 'PhonePe Deals (VM-PHONPE)',
    channel: 'Demo SMS',
    rawText:
      'Shop on Myntra using PhonePe and get ₹100 cashback on eligible purchases. Min order ₹999, max cashback ₹100. Offer valid until 01 Dec 2026. T&C: Applicable on PhonePe UPI payments on Myntra. https://www.phonepe.com/offers/',
  },
  {
    id: 'offer-sms-gpay-discount',
    dateIso: '2026-11-27',
    dateLabel: '27 Nov 2026 · 05:20 PM',
    sender: 'Google Pay (AD-GPAYIN)',
    channel: 'Demo SMS',
    rawText:
      'Pay using Google Pay and get ₹50 instant discount on eligible purchases of ₹500 or more at partner stores. Valid for verified UPI users.',
  },
  {
    id: 'offer-sms-amazonpay-bill',
    dateIso: '2026-11-26',
    dateLabel: '26 Nov 2026 · 11:00 AM',
    sender: 'Amazon Pay (AD-AMZPAY)',
    channel: 'Demo SMS',
    rawText:
      'Pay your electricity bill using Amazon Pay UPI and earn ₹75 cashback. Minimum bill payment ₹500, maximum cashback ₹75. Valid till 10 Dec 2026. T&C apply: Offer valid on first electricity bill payment of the month. https://www.amazon.in/amazonpay',
  },
  {
    id: 'offer-sms-phonepe-reward',
    dateIso: '2026-11-25',
    dateLabel: '25 Nov 2026 · 06:10 PM',
    sender: 'PhonePe Rewards (VM-PHONPE)',
    channel: 'Demo SMS',
    rawText:
      'Win an assured Scratch Card reward up to ₹250 on Swiggy food orders paid via PhonePe UPI. Min spend ₹299. Valid until 12 Dec 2026. Terms and conditions: Reward unlocked after successful order.',
  },
];



