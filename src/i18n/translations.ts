import type { LanguageCode } from '../types/saferoute';

export interface TranslationStrings {
  navDashboard: string;
  navRoutes: string;
  navSos: string;
  navAlerts: string;
  navTrack: string;
  navSettings: string;
  signOut: string;
  settingsTitle: string;
  settingsSubtitle: string;
  appearanceTitle: string;
  appearanceSubtitle: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  languageTitle: string;
  languageSubtitle: string;
  safetyPrefsTitle: string;
  safetyPrefsSubtitle: string;
  sosCountdownLabel: string;
  sosCountdownDesc: string;
  highAccuracyLabel: string;
  highAccuracyDesc: string;
  accountTitle: string;
  safeRouteSuggestions: string;
  communityAlerts: string;
  emergencyPreparedness: string;
  guardianLiveTracker: string;
  signInBtn: string;
  createAccountBtn: string;
  demoModeBtn: string;
  heroHeadline: string;
  heroSubheadline: string;
}

export const LANGUAGE_OPTIONS: Array<{
  code: LanguageCode;
  label: string;
  nativeLabel: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
];

export const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  en: {
    navDashboard: 'Dashboard',
    navRoutes: 'Routes',
    navSos: 'SOS',
    navAlerts: 'Alerts',
    navTrack: 'Track',
    navSettings: 'Settings',
    signOut: 'Sign Out',
    settingsTitle: 'App Settings',
    settingsSubtitle: 'Customize appearance, language, and travel safety controls',
    appearanceTitle: 'Theme & Appearance',
    appearanceSubtitle: 'Choose how SafeRoute looks on Web and Android',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSystem: 'System',
    languageTitle: 'Language Preference',
    languageSubtitle: 'Select your preferred display language',
    safetyPrefsTitle: 'Safety Controls',
    safetyPrefsSubtitle: 'Manage SOS activation and GPS accuracy',
    sosCountdownLabel: '3-Second SOS Countdown',
    sosCountdownDesc: 'Gives a 3-second cancel window before sending SOS',
    highAccuracyLabel: 'High-Accuracy GPS',
    highAccuracyDesc: 'Uses precise satellite GPS for live route tracking',
    accountTitle: 'Account & Connection',
    safeRouteSuggestions: 'Safe Route Suggestions',
    communityAlerts: 'COMMUNITY ALERTS',
    emergencyPreparedness: 'Emergency Preparedness',
    guardianLiveTracker: 'Guardian Live Tracker',
    signInBtn: 'Sign In',
    createAccountBtn: 'Create Account',
    demoModeBtn: 'Continue in Instant Demo Mode',
    heroHeadline: 'Travel Smarter. Arrive Safer.',
    heroSubheadline:
      'AI-assisted route safety scoring, real-time guardian tracking, community hazard alerts, and instant SOS — unified across Web and Android.',
  },
  hi: {
    navDashboard: 'डैशबोर्ड',
    navRoutes: 'रास्ते',
    navSos: 'SOS',
    navAlerts: 'अलर्ट',
    navTrack: 'ट्रैक',
    navSettings: 'सेटिंग्स',
    signOut: 'लॉग आउट',
    settingsTitle: 'ऐप सेटिंग्स',
    settingsSubtitle: 'थीम, भाषा और सुरक्षा विकल्प चुनें',
    appearanceTitle: 'थीम और रूप',
    appearanceSubtitle: 'वेब और एंड्रॉइड के लिए थीम चुनें',
    themeLight: 'लाइट',
    themeDark: 'डार्क',
    themeSystem: 'सिस्टम',
    languageTitle: 'भाषा प्राथमिकता',
    languageSubtitle: 'अपनी पसंदीदा भाषा चुनें',
    safetyPrefsTitle: 'सुरक्षा नियंत्रण',
    safetyPrefsSubtitle: 'SOS और GPS सटीकता प्रबंधित करें',
    sosCountdownLabel: '3-सेकंड SOS काउंटडाउन',
    sosCountdownDesc: 'SOS भेजने से पहले रद्द करने के लिए 3 सेकंड का समय',
    highAccuracyLabel: 'हाई-एक्यूरेसी GPS',
    highAccuracyDesc: 'लाइव ट्रैकिंग के लिए सटीक GPS का उपयोग करें',
    accountTitle: 'खाता और कनेक्शन',
    safeRouteSuggestions: 'सुरक्षित मार्ग सुझाव',
    communityAlerts: 'सामुदायिक अलर्ट',
    emergencyPreparedness: 'आपातकालीन SOS',
    guardianLiveTracker: 'गार्जियन लाइव ट्रैकर',
    signInBtn: 'साइन इन',
    createAccountBtn: 'खाता बनाएं',
    demoModeBtn: 'तुरंत डेमो मोड में जारी रखें',
    heroHeadline: 'समझदारी से यात्रा करें, सुरक्षित पहुंचें।',
    heroSubheadline:
      'सुरक्षित मार्ग स्कोरिंग, लाइव गार्जियन ट्रैकिंग, सामुदायिक अलर्ट और तुरंत SOS — वेब और एंड्रॉइड पर एक समान अनुभव।',
  },
  ta: {
    navDashboard: 'டாஷ்போர்டு',
    navRoutes: 'பாதைகள்',
    navSos: 'SOS',
    navAlerts: 'எச்சரிக்கை',
    navTrack: 'கண்காணி',
    navSettings: 'அமைப்புகள்',
    signOut: 'வெளியேறு',
    settingsTitle: 'செயலி அமைப்புகள்',
    settingsSubtitle: 'தீம், மொழி மற்றும் பாதுகாப்பு விருப்பங்களை மாற்றவும்',
    appearanceTitle: 'தீம் மற்றும் தோற்றம்',
    appearanceSubtitle: 'வெப் மற்றும் ஆண்ட்ராய்டு தோற்றத்தைத் தேர்வு செய்யவும்',
    themeLight: 'லைட்',
    themeDark: 'டார்க்',
    themeSystem: 'சிஸ்டம்',
    languageTitle: 'மொழி விருப்பம்',
    languageSubtitle: 'உங்கள் விருப்ப மொழியைத் தேர்ந்தெடுக்கவும்',
    safetyPrefsTitle: 'பாதுகாப்பு கட்டுப்பாடுகள்',
    safetyPrefsSubtitle: 'SOS மற்றும் GPS துல்லியத்தை நிர்வகிக்கவும்',
    sosCountdownLabel: '3-விநாடி SOS கவுண்ட்டவுன்',
    sosCountdownDesc: 'SOS அனுப்பும் முன் ரத்து செய்ய 3 விநாடி அவகாசம்',
    highAccuracyLabel: 'துல்லியமான GPS',
    highAccuracyDesc: 'நேரடி பயண கண்காணிப்புக்கு துல்லியமான GPS',
    accountTitle: 'கணக்கு மற்றும் இணைப்பு',
    safeRouteSuggestions: 'பாதுகாப்பான பாதை பரிந்துரைகள்',
    communityAlerts: 'சமூக எச்சரிக்கைகள்',
    emergencyPreparedness: 'அவசர SOS',
    guardianLiveTracker: 'பாதுகாவலர் நேரடி கண்காணிப்பு',
    signInBtn: 'உள்நுழைக',
    createAccountBtn: 'கணக்கு உருவாக்கவும்',
    demoModeBtn: 'உடனடி டெமோ முறையில் தொடரவும்',
    heroHeadline: 'புத்திசாலித்தனமாக பயணியுங்கள். பாதுகாப்பாக செல்லுங்கள்.',
    heroSubheadline:
      'பாதுகாப்பான பாதை மதிப்பீடு, நேரடி பாதுகாவலர் கண்காணிப்பு, சமூக எச்சரிக்கைகள் மற்றும் உடனடி SOS — வெப் மற்றும் ஆண்ட்ராய்டில்.',
  },
  te: {
    navDashboard: 'డాష్‌బోర్డ్',
    navRoutes: 'మార్గాలు',
    navSos: 'SOS',
    navAlerts: 'హెచ్చరికలు',
    navTrack: 'ట్రాక్',
    navSettings: 'సెట్టింగ్స్',
    signOut: 'సైన్ అవుట్',
    settingsTitle: 'యాప్ సెట్టింగ్స్',
    settingsSubtitle: 'థీమ్, భాష మరియు భద్రతా సెట్టింగ్స్ మార్చండి',
    appearanceTitle: 'థీమ్ మరియు రూపం',
    appearanceSubtitle: 'వెబ్ మరియు ఆండ్రాయిడ్ కోసం థీమ్ ఎంచుకోండి',
    themeLight: 'లైట్',
    themeDark: 'డార్క్',
    themeSystem: 'సిస్టమ్',
    languageTitle: 'భాష ప్రాధాన్యత',
    languageSubtitle: 'మీకు కావలసిన భాషను ఎంచుకోండి',
    safetyPrefsTitle: 'భద్రతా నియంత్రణలు',
    safetyPrefsSubtitle: 'SOS మరియు GPS ఖచ్చితత్వాన్ని నిర్వహించండి',
    sosCountdownLabel: '3-సెకన్ల SOS కౌంట్‌డౌన్',
    sosCountdownDesc: 'SOS పంపే ముందు రద్దు చేయడానికి 3 సెకన్ల సమయం',
    highAccuracyLabel: 'హై-అక్యూరసీ GPS',
    highAccuracyDesc: 'లైవ్ ట్రిప్ ట్రాకింగ్ కోసం ఖచ్చితమైన GPS',
    accountTitle: 'ఖాతా మరియు కనెక్షన్',
    safeRouteSuggestions: 'సురక్షిత మార్గ సూచనలు',
    communityAlerts: 'కమ్యూనిటీ హెచ్చరికలు',
    emergencyPreparedness: 'అత్యవసర SOS',
    guardianLiveTracker: 'గార్డియన్ లైవ్ ట్రాకర్',
    signInBtn: 'సైన్ ఇన్',
    createAccountBtn: 'ఖాతా సృష్టించండి',
    demoModeBtn: 'తక్షణ డెమో మోడ్‌లో కొనసాగండి',
    heroHeadline: 'తెలివిగా ప్రయాణించండి. సురక్షితంగా చేరుకోండి.',
    heroSubheadline:
      'సురక్షిత మార్గ స్కోరింగ్, లైవ్ గార్డియన్ ట్రాకింగ్, కమ్యూనిటీ హెచ్చరికలు మరియు తక్షణ SOS — వెబ్ మరియు ఆండ్రాయిడ్‌లో ఒకే UI.',
  },
};

export function getTranslations(lang: LanguageCode): TranslationStrings {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}
