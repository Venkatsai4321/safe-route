export type AppTab =
  | 'dashboard'
  | 'routes'
  | 'sos'
  | 'alerts'
  | 'track'
  | 'settings';

export type ThemeMode = 'light' | 'dark' | 'system';
export type LanguageCode = 'en' | 'hi' | 'ta' | 'te';

export interface AppPreferences {
  theme: ThemeMode;
  language: LanguageCode;
  sosCountdown: boolean;
  highAccuracyGps: boolean;
  autoSirenOnSos: boolean;
  attachMedicalToSos: boolean;
  bloodGroup: string;
  homeAddress: string;
  defaultCheckInMinutes: 15 | 30;
  autoAlertOnStop: boolean;
  stationaryMinutes: 10 | 15 | 20 | 30;
}

export type ReportCategory =
  | 'crime'
  | 'accident'
  | 'lighting'
  | 'hazard'
  | 'harassment'
  | 'safe_haven';

export type ReportSeverity = 'low' | 'medium' | 'high';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  activeTripId: string | null;
  isDemo?: boolean;
}

export interface GuardianContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
  email?: string;
  guardianUid?: string | null;
  createdAtMs: number;
}

export interface SafetyReport {
  id: string;
  reporterId: string;
  reporterName: string;
  category: ReportCategory;
  severity: ReportSeverity;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  status: 'active' | 'resolved';
  confirmations: number;
  confirmedBy: string[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TripSession {
  id: string;
  userId: string;
  travelerName: string;
  originName: string;
  destinationName: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  currentLat: number;
  currentLng: number;
  safetyScore: number;
  status: 'active' | 'arrived' | 'sos' | 'cancelled';
  shareCode: string;
  guardianEmails: string[];
  guardianUids: string[];
  startedAtMs: number;
  arrivedAtMs: number | null;
  updatedAtMs: number;
}

export interface SosAlert {
  id: string;
  userId: string;
  userName: string;
  phone: string;
  tripId: string | null;
  latitude: number;
  longitude: number;
  address: string;
  message: string;
  status: 'active' | 'resolved';
  guardianUids: string[];
  guardianEmails: string[];
  createdAtMs: number;
  resolvedAtMs: number | null;
}

export interface RouteOption {
  id: string;
  label: string;
  coordinates: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
  safetyScore: number;
  riskTier: 'safe' | 'moderate' | 'high_risk';
  nearbyIncidents: SafetyReport[];
  safeHavensCount: number;
  recommended: boolean;
}

export interface GeocodedPlace {
  displayName: string;
  shortName: string;
  lat: number;
  lng: number;
}
