import type { AppPreferences, ThemeMode } from '../types/saferoute';

const PREFS_KEY = 'saferoute_preferences';

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'light',
  language: 'en',
  sosCountdown: true,
  highAccuracyGps: true,
  autoSirenOnSos: false,
  attachMedicalToSos: true,
  bloodGroup: '',
  homeAddress: '',
  defaultCheckInMinutes: 15,
  autoAlertOnStop: true,
  stationaryMinutes: 15,
};

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      theme:
        parsed.theme === 'dark' ||
        parsed.theme === 'light' ||
        parsed.theme === 'system'
          ? parsed.theme
          : 'light',
      language:
        parsed.language === 'en' ||
        parsed.language === 'hi' ||
        parsed.language === 'ta' ||
        parsed.language === 'te'
          ? parsed.language
          : 'en',
      sosCountdown:
        typeof parsed.sosCountdown === 'boolean' ? parsed.sosCountdown : true,
      highAccuracyGps:
        typeof parsed.highAccuracyGps === 'boolean'
          ? parsed.highAccuracyGps
          : true,
      autoSirenOnSos:
        typeof parsed.autoSirenOnSos === 'boolean'
          ? parsed.autoSirenOnSos
          : false,
      attachMedicalToSos:
        typeof parsed.attachMedicalToSos === 'boolean'
          ? parsed.attachMedicalToSos
          : true,
      bloodGroup: typeof parsed.bloodGroup === 'string' ? parsed.bloodGroup : '',
      homeAddress:
        typeof parsed.homeAddress === 'string' ? parsed.homeAddress : '',
      defaultCheckInMinutes: parsed.defaultCheckInMinutes === 30 ? 30 : 15,
      autoAlertOnStop:
        typeof parsed.autoAlertOnStop === 'boolean'
          ? parsed.autoAlertOnStop
          : true,
      stationaryMinutes:
        parsed.stationaryMinutes === 10 ||
        parsed.stationaryMinutes === 15 ||
        parsed.stationaryMinutes === 20 ||
        parsed.stationaryMinutes === 30
          ? parsed.stationaryMinutes
          : 15,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
    return 'light';
  }
  return mode;
}

export function applyThemeToDocument(mode: ThemeMode): void {
  const effective = resolveTheme(mode);
  document.documentElement.setAttribute('data-theme', effective);
}
