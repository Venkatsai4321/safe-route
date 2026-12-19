import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

const FALLBACK_PUBLIC_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyC2Wt1cYPNuwZnmadb9MbIbPhI7_DSv6Xw',
  authDomain: 'saferoute-6a1bf.firebaseapp.com',
  projectId: 'saferoute-6a1bf',
  storageBucket: 'saferoute-6a1bf.firebasestorage.app',
  messagingSenderId: '699426787326',
  appId: '1:699426787326:web:e0751c87be127f06e6faaf',
  measurementId: 'G-G8X2QHMJ5C',
};

function isValidConfigValue(value: string | undefined): value is string {
  return Boolean(
    value &&
      value.trim().length > 0 &&
      !value.startsWith('your-') &&
      !value.includes('your-project-id'),
  );
}

const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
const envAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
const envStorageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined;
const envMessagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined;
const envAppId = import.meta.env.VITE_FIREBASE_APP_ID as string | undefined;
const envMeasurementId = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined;

const firebaseConfig = {
  apiKey: isValidConfigValue(envApiKey) ? envApiKey : FALLBACK_PUBLIC_FIREBASE_CONFIG.apiKey,
  authDomain: isValidConfigValue(envAuthDomain) ? envAuthDomain : FALLBACK_PUBLIC_FIREBASE_CONFIG.authDomain,
  projectId: isValidConfigValue(envProjectId) ? envProjectId : FALLBACK_PUBLIC_FIREBASE_CONFIG.projectId,
  storageBucket: isValidConfigValue(envStorageBucket) ? envStorageBucket : FALLBACK_PUBLIC_FIREBASE_CONFIG.storageBucket,
  messagingSenderId: isValidConfigValue(envMessagingSenderId) ? envMessagingSenderId : FALLBACK_PUBLIC_FIREBASE_CONFIG.messagingSenderId,
  appId: isValidConfigValue(envAppId) ? envAppId : FALLBACK_PUBLIC_FIREBASE_CONFIG.appId,
  measurementId: isValidConfigValue(envMeasurementId) ? envMeasurementId : FALLBACK_PUBLIC_FIREBASE_CONFIG.measurementId,
};

export const isFirebaseConfigured =
  isValidConfigValue(firebaseConfig.apiKey) &&
  isValidConfigValue(firebaseConfig.authDomain) &&
  isValidConfigValue(firebaseConfig.projectId) &&
  isValidConfigValue(firebaseConfig.appId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let analytics: Analytics | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  try {
    db = initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = getFirestore(app);
  }

  if (firebaseConfig.measurementId && typeof window !== 'undefined') {
    void isSupported()
      .then((supported) => {
        if (supported && app) {
          analytics = getAnalytics(app);
        }
      })
      .catch(() => undefined);
  }
}

export { analytics, app, auth, db };
