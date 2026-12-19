import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { DEMO_GUARDIANS, DEMO_PAST_TRIPS, DEMO_REPORTS } from '../data/seedData';
import type {
  GuardianContact,
  LatLng,
  ReportCategory,
  ReportSeverity,
  SafetyReport,
  SosAlert,
  TripSession,
  UserProfile,
} from '../types/saferoute';
import { auth, db, isFirebaseConfigured } from './firebase';

const STORAGE_KEYS = {
  user: 'saferoute_demo_user',
  guardians: 'saferoute_demo_guardians',
  reports: 'saferoute_demo_reports',
  trips: 'saferoute_demo_trips',
  sos: 'saferoute_demo_sos',
};

const demoListeners = new Set<() => void>();
let suppressAuthDuringRegistration = false;

function notifyDemoListeners(): void {
  demoListeners.forEach((cb) => cb());
}

function subscribeDemo(cb: () => void): () => void {
  demoListeners.add(cb);
  return () => demoListeners.delete(cb);
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
  notifyDemoListeners();
}

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function generateShareCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SR-${num}`;
}

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Invalid email or password, or account not created yet. Try Create Account.';
    case 'auth/email-already-in-use':
      return 'This email is already registered. Switch to Sign In.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'Email/Password sign-in is not enabled in Firebase Console yet. Enable it under Authentication -> Sign-in method.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error reaching Firebase. Check your internet connection.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed.';
  }
}

function formatFirestoreError(err: unknown, context: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'permission-denied':
      return `Firestore permission denied while saving ${context}. Deploy firestore.rules to project saferoute-6a1bf and ensure you are signed in.`;
    case 'failed-precondition':
      return `Cloud Firestore database/index is not ready for ${context}. Check Firebase Console -> Firestore Database.`;
    case 'unavailable':
      return `Network unavailable while saving ${context} to Firestore. Check your internet connection.`;
    case 'unauthenticated':
      return `Please sign in again before saving ${context}.`;
    default:
      return err instanceof Error ? err.message : `Could not save ${context}.`;
  }
}

export function subscribeAuthUser(
  onChange: (user: UserProfile | null) => void,
): () => void {
  if (isFirebaseConfigured && auth && db) {
    const firebaseAuth = auth;
    const firestore = db;

    const unsubDemo = subscribeDemo(() => {
      if (!firebaseAuth.currentUser) {
        onChange(readLocal<UserProfile | null>(STORAGE_KEYS.user, null));
      }
    });

    const unsubAuth = onAuthStateChanged(firebaseAuth, async (fbUser) => {
      if (suppressAuthDuringRegistration && fbUser) {
        return;
      }
      if (!fbUser) {
        const demoUser = readLocal<UserProfile | null>(STORAGE_KEYS.user, null);
        onChange(demoUser);
        return;
      }

      const fallbackProfile: UserProfile = {
        uid: fbUser.uid,
        displayName:
          fbUser.displayName || fbUser.email?.split('@')[0] || 'Traveler',
        email: fbUser.email || '',
        phone: '',
        activeTripId: null,
      };

      try {
        const userRef = doc(firestore, 'users', fbUser.uid);
        const snap = await Promise.race([
          getDoc(userRef),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Firestore timeout')), 2500),
          ),
        ]);
        if (snap.exists()) {
          const data = snap.data();
          onChange({
            uid: fbUser.uid,
            displayName: String(
              data.displayName || fallbackProfile.displayName,
            ),
            email: String(data.email || fallbackProfile.email),
            phone: String(data.phone || ''),
            activeTripId: (data.activeTripId as string | null) ?? null,
          });
          return;
        }

        const profile = {
          uid: fbUser.uid,
          displayName: fallbackProfile.displayName,
          email: fallbackProfile.email,
          phone: '',
          activeTripId: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await Promise.race([
          setDoc(userRef, profile),
          new Promise<void>((resolve) => setTimeout(resolve, 2500)),
        ]);
      } catch (err) {
        console.warn('Firestore profile sync skipped:', err);
      }

      onChange(fallbackProfile);
    });

    return () => {
      unsubAuth();
      unsubDemo();
    };
  }

  const emitDemo = () => {
    onChange(readLocal<UserProfile | null>(STORAGE_KEYS.user, null));
  };
  emitDemo();
  return subscribeDemo(emitDemo);
}

export async function signInUser(email: string, password: string): Promise<void> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase configuration missing. Check firebase.ts or .env keys.');
  }
  const firebaseAuth = auth;
  try {
    await Promise.race([
      signInWithEmailAndPassword(firebaseAuth, email.trim(), password),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error('Sign in timed out. Check your internet connection and try again.')),
          12000,
        ),
      ),
    ]);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function registerUser(
  displayName: string,
  email: string,
  password: string,
  phone: string,
): Promise<void> {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error('Firebase configuration missing. Check firebase.ts or .env keys.');
  }
  const cleanName = displayName.trim().slice(0, 80);
  const cleanEmail = email.trim().slice(0, 254);
  const cleanPhone = phone.trim().slice(0, 30);

  suppressAuthDuringRegistration = true;
  try {
    const cred = await Promise.race([
      createUserWithEmailAndPassword(auth, cleanEmail, password),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error('Account creation timed out. Check your internet connection and try again.')),
          12000,
        ),
      ),
    ]);
    try {
      await updateProfile(cred.user, { displayName: cleanName });
    } catch (err) {
      console.warn('Profile display name update skipped:', err);
    }
    try {
      await Promise.race([
        setDoc(doc(db, 'users', cred.user.uid), {
          uid: cred.user.uid,
          displayName: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          activeTripId: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        new Promise<void>((resolve) => setTimeout(resolve, 3500)),
      ]);
    } catch (err) {
      console.warn('Could not create Firestore user document yet:', err);
    }
    // Sign out immediately so the user returns to the Sign In screen before entering the Dashboard.
    await Promise.race([
      signOut(auth),
      new Promise<void>((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch (err) {
    throw new Error(formatAuthError(err));
  } finally {
    suppressAuthDuringRegistration = false;
  }
}

export function signInDemoUser(displayName = 'Y. Venkata Sai'): void {
  const existingReports = localStorage.getItem(STORAGE_KEYS.reports);
  if (!existingReports) {
    localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(DEMO_REPORTS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.guardians)) {
    localStorage.setItem(STORAGE_KEYS.guardians, JSON.stringify(DEMO_GUARDIANS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.trips)) {
    localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify(DEMO_PAST_TRIPS));
  }
  writeLocal<UserProfile>(STORAGE_KEYS.user, {
    uid: 'demo-user',
    displayName,
    email: 'sai.traveler@simats.edu',
    phone: '+91 98765 43210',
    activeTripId: null,
    isDemo: true,
  });
}

export async function signOutUser(isDemo?: boolean): Promise<void> {
  if (isDemo || !isFirebaseConfigured || !auth) {
    localStorage.removeItem(STORAGE_KEYS.user);
    notifyDemoListeners();
    return;
  }
  await signOut(auth);
}

export function subscribeSafetyReports(
  user: UserProfile,
  onChange: (reports: SafetyReport[]) => void,
): () => void {
  if (isFirebaseConfigured && db && !user.isDemo) {
    const q = query(
      collection(db, 'safetyReports'),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    let autoSeedTriggered = false;
    return onSnapshot(
      q,
      (snap) => {
        const items: SafetyReport[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            reporterId: String(data.reporterId || ''),
            reporterName: String(data.reporterName || 'Community'),
            category: (data.category as ReportCategory) || 'hazard',
            severity: (data.severity as ReportSeverity) || 'medium',
            title: String(data.title || ''),
            description: String(data.description || ''),
            latitude: Number(data.latitude || 0),
            longitude: Number(data.longitude || 0),
            address: String(data.address || ''),
            status: data.status === 'resolved' ? 'resolved' : 'active',
            confirmations: Number(data.confirmations || 1),
            confirmedBy: Array.isArray(data.confirmedBy)
              ? (data.confirmedBy as string[])
              : [],
            createdAtMs: tsToMs(data.createdAt),
            updatedAtMs: tsToMs(data.updatedAt),
          };
        });
        onChange(items);

        // Automatically seed community safety alerts once if collection has fewer than 3 entries
        const seedFlag = `saferoute_seeded_alerts_${user.uid}`;
        if (
          items.length < 3 &&
          !autoSeedTriggered &&
          !localStorage.getItem(seedFlag)
        ) {
          autoSeedTriggered = true;
          localStorage.setItem(seedFlag, '1');
          void seedStarterCommunityAlerts(user, items);
        }
      },
      (err) => {
        console.warn('Safety reports Firestore fallback:', err);
        onChange(readLocal<SafetyReport[]>(STORAGE_KEYS.reports, DEMO_REPORTS));
      },
    );
  }

  const emit = () => {
    const items = readLocal<SafetyReport[]>(STORAGE_KEYS.reports, DEMO_REPORTS);
    onChange([...items].sort((a, b) => b.createdAtMs - a.createdAtMs));
  };
  emit();
  return subscribeDemo(emit);
}

export async function createSafetyReport(
  user: UserProfile,
  input: {
    category: ReportCategory;
    severity: ReportSeverity;
    title: string;
    description: string;
    latitude: number;
    longitude: number;
    address: string;
  },
): Promise<void> {
  if (isFirebaseConfigured && db && !user.isDemo) {
    try {
      await addDoc(collection(db, 'safetyReports'), {
        reporterId: user.uid,
        reporterName: (user.displayName.trim() || 'SafeRoute Traveler').slice(0, 80),
        category: input.category,
        severity: input.severity,
        title: input.title.trim().slice(0, 120),
        description: input.description.trim().slice(0, 1000),
        latitude: input.latitude,
        longitude: input.longitude,
        address: input.address.trim().slice(0, 200),
        status: 'active',
        confirmations: 1,
        confirmedBy: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      throw new Error(formatFirestoreError(err, 'safety report'));
    }
    return;
  }

  const current = readLocal<SafetyReport[]>(STORAGE_KEYS.reports, DEMO_REPORTS);
  const now = Date.now();
  const next: SafetyReport = {
    id: `rep-${now}`,
    reporterId: user.uid,
    reporterName: user.displayName,
    category: input.category,
    severity: input.severity,
    title: input.title.trim(),
    description: input.description.trim(),
    latitude: input.latitude,
    longitude: input.longitude,
    address: input.address.trim(),
    status: 'active',
    confirmations: 1,
    confirmedBy: [user.uid],
    createdAtMs: now,
    updatedAtMs: now,
  };
  writeLocal(STORAGE_KEYS.reports, [next, ...current]);
}

export async function seedStarterCommunityAlerts(
  user: UserProfile,
  existing: SafetyReport[] = [],
): Promise<number> {
  const existingTitles = new Set(
    existing.map((r) => r.title.trim().toLowerCase()),
  );
  const toAdd = DEMO_REPORTS.filter(
    (r) => !existingTitles.has(r.title.trim().toLowerCase()),
  );
  if (toAdd.length === 0) return 0;

  if (isFirebaseConfigured && db && !user.isDemo) {
    let added = 0;
    for (const item of toAdd) {
      await addDoc(collection(db, 'safetyReports'), {
        reporterId: user.uid,
        reporterName: item.reporterName.slice(0, 80),
        category: item.category,
        severity: item.severity,
        title: item.title.slice(0, 120),
        description: item.description.slice(0, 1000),
        latitude: item.latitude,
        longitude: item.longitude,
        address: item.address.slice(0, 200),
        status: 'active',
        confirmations: 1,
        confirmedBy: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      added += 1;
    }
    return added;
  }

  const current = readLocal<SafetyReport[]>(STORAGE_KEYS.reports, DEMO_REPORTS);
  const currentTitles = new Set(current.map((r) => r.title.trim().toLowerCase()));
  const missingLocal = DEMO_REPORTS.filter(
    (r) => !currentTitles.has(r.title.trim().toLowerCase()),
  );
  if (missingLocal.length > 0) {
    writeLocal(STORAGE_KEYS.reports, [...missingLocal, ...current]);
  }
  return missingLocal.length;
}

export async function confirmSafetyReport(
  user: UserProfile,
  report: SafetyReport,
): Promise<void> {
  if (report.confirmedBy.includes(user.uid)) return;

  if (isFirebaseConfigured && db && !user.isDemo) {
    await updateDoc(doc(db, 'safetyReports', report.id), {
      confirmations: increment(1),
      confirmedBy: arrayUnion(user.uid),
    });
    return;
  }

  const current = readLocal<SafetyReport[]>(STORAGE_KEYS.reports, DEMO_REPORTS);
  writeLocal(
    STORAGE_KEYS.reports,
    current.map((r) =>
      r.id === report.id
        ? {
            ...r,
            confirmations: r.confirmations + 1,
            confirmedBy: [...r.confirmedBy, user.uid],
            updatedAtMs: Date.now(),
          }
        : r,
    ),
  );
}

export async function resolveSafetyReport(
  user: UserProfile,
  reportId: string,
): Promise<void> {
  if (isFirebaseConfigured && db && !user.isDemo) {
    await updateDoc(doc(db, 'safetyReports', reportId), {
      status: 'resolved',
      updatedAt: serverTimestamp(),
    });
    return;
  }

  const current = readLocal<SafetyReport[]>(STORAGE_KEYS.reports, DEMO_REPORTS);
  writeLocal(
    STORAGE_KEYS.reports,
    current.map((r) =>
      r.id === reportId ? { ...r, status: 'resolved', updatedAtMs: Date.now() } : r,
    ),
  );
}

export function subscribeGuardians(
  user: UserProfile,
  onChange: (guardians: GuardianContact[]) => void,
): () => void {
  if (isFirebaseConfigured && db && !user.isDemo) {
    const colRef = collection(db, 'users', user.uid, 'guardians');
    return onSnapshot(
      colRef,
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name || ''),
              phone: String(data.phone || ''),
              relation: String(data.relation || 'Family'),
              email: data.email ? String(data.email) : undefined,
              guardianUid: (data.guardianUid as string | null) ?? null,
              createdAtMs: tsToMs(data.createdAt),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        onChange(items);
      },
      (err) => {
        console.warn('Guardians Firestore subscription error:', err);
      },
    );
  }

  const emit = () => {
    onChange(readLocal<GuardianContact[]>(STORAGE_KEYS.guardians, DEMO_GUARDIANS));
  };
  emit();
  return subscribeDemo(emit);
}

export async function addGuardianContact(
  user: UserProfile,
  input: { name: string; phone: string; relation: string; email?: string },
): Promise<void> {
  const cleanName = input.name.trim().slice(0, 80);
  const cleanPhone = input.phone.trim().slice(0, 30);
  const cleanRelation = input.relation.trim().slice(0, 40) || 'Guardian';
  const cleanEmail = (input.email || '').trim().toLowerCase().slice(0, 254);

  if (!cleanName) {
    throw new Error('Please enter a guardian or parent name.');
  }
  if (cleanPhone.length < 3) {
    throw new Error('Please enter a valid mobile number (at least 3 digits).');
  }
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (cleanEmail && !emailRegex.test(cleanEmail)) {
    throw new Error('Please enter a valid email address or leave email blank.');
  }

  if (isFirebaseConfigured && db && !user.isDemo) {
    try {
      await addDoc(collection(db, 'users', user.uid, 'guardians'), {
        name: cleanName,
        phone: cleanPhone,
        relation: cleanRelation,
        email: cleanEmail,
        guardianUid: null,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      throw new Error(formatFirestoreError(err, 'guardian contact'));
    }
    return;
  }

  const current = readLocal<GuardianContact[]>(
    STORAGE_KEYS.guardians,
    DEMO_GUARDIANS,
  );
  const next: GuardianContact = {
    id: `guardian-${Date.now()}`,
    name: cleanName,
    phone: cleanPhone,
    relation: cleanRelation,
    email: cleanEmail || undefined,
    guardianUid: null,
    createdAtMs: Date.now(),
  };
  writeLocal(STORAGE_KEYS.guardians, [next, ...current]);
}

export async function deleteGuardianContact(
  user: UserProfile,
  guardianId: string,
): Promise<void> {
  if (isFirebaseConfigured && db && !user.isDemo) {
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'guardians', guardianId));
    } catch (err) {
      throw new Error(formatFirestoreError(err, 'guardian deletion'));
    }
    return;
  }
  const current = readLocal<GuardianContact[]>(
    STORAGE_KEYS.guardians,
    DEMO_GUARDIANS,
  );
  writeLocal(
    STORAGE_KEYS.guardians,
    current.filter((g) => g.id !== guardianId),
  );
}

export function subscribeUserTrips(
  user: UserProfile,
  onChange: (trips: TripSession[]) => void,
): () => void {
  if (isFirebaseConfigured && db && !user.isDemo) {
    const q = query(
      collection(db, 'trips'),
      where('userId', '==', user.uid),
    );
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => mapTripDoc(d.id, d.data()))
          .sort((a, b) => b.startedAtMs - a.startedAtMs)
          .slice(0, 20);
        onChange(items);
      },
      (err) => {
        console.warn('Trips Firestore subscription error:', err);
      },
    );
  }

  const emit = () => {
    const trips = readLocal<TripSession[]>(STORAGE_KEYS.trips, DEMO_PAST_TRIPS);
    onChange([...trips].sort((a, b) => b.startedAtMs - a.startedAtMs));
  };
  emit();
  return subscribeDemo(emit);
}

function mapTripDoc(id: string, data: Record<string, unknown>): TripSession {
  return {
    id,
    userId: String(data.userId || ''),
    travelerName: String(data.travelerName || 'Traveler'),
    originName: String(data.originName || ''),
    destinationName: String(data.destinationName || ''),
    originLat: Number(data.originLat || 0),
    originLng: Number(data.originLng || 0),
    destLat: Number(data.destLat || 0),
    destLng: Number(data.destLng || 0),
    currentLat: Number(data.currentLat || 0),
    currentLng: Number(data.currentLng || 0),
    safetyScore: Number(data.safetyScore || 90),
    status: (data.status as TripSession['status']) || 'active',
    shareCode: String(data.shareCode || ''),
    guardianEmails: Array.isArray(data.guardianEmails)
      ? (data.guardianEmails as string[])
      : [],
    guardianUids: Array.isArray(data.guardianUids)
      ? (data.guardianUids as string[])
      : [],
    startedAtMs: tsToMs(data.startedAt),
    arrivedAtMs: data.arrivedAt ? tsToMs(data.arrivedAt) : null,
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export async function startSafeTrip(
  user: UserProfile,
  guardians: GuardianContact[],
  input: {
    originName: string;
    destinationName: string;
    origin: LatLng;
    destination: LatLng;
    safetyScore: number;
  },
): Promise<TripSession> {
  const shareCode = generateShareCode();
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const guardianEmails = guardians
    .map((g) => g.email?.trim() || '')
    .filter((e) => emailRegex.test(e))
    .slice(0, 10);
  const guardianUids = guardians
    .map((g) => g.guardianUid)
    .filter((id): id is string => Boolean(id))
    .slice(0, 10);

  const travelerName = (user.displayName.trim() || 'SafeRoute Traveler').slice(0, 80);
  const originName = (input.originName.trim() || 'Current GPS Location').slice(0, 200);
  const destinationName = (input.destinationName.trim() || 'Destination').slice(0, 200);
  const safetyScore = Math.max(0, Math.min(100, Math.round(input.safetyScore)));

  if (isFirebaseConfigured && db && !user.isDemo) {
    try {
      const docRef = await addDoc(collection(db, 'trips'), {
        userId: user.uid,
        travelerName,
        originName,
        destinationName,
        originLat: input.origin.lat,
        originLng: input.origin.lng,
        destLat: input.destination.lat,
        destLng: input.destination.lng,
        currentLat: input.origin.lat,
        currentLng: input.origin.lng,
        safetyScore,
        status: 'active',
        shareCode,
        guardianEmails,
        guardianUids,
        startedAt: serverTimestamp(),
        arrivedAt: null,
        updatedAt: serverTimestamp(),
      });
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          activeTripId: docRef.id,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal if user profile doc has not been created yet
      }
      const now = Date.now();
      return {
        id: docRef.id,
        userId: user.uid,
        travelerName,
        originName,
        destinationName,
        originLat: input.origin.lat,
        originLng: input.origin.lng,
        destLat: input.destination.lat,
        destLng: input.destination.lng,
        currentLat: input.origin.lat,
        currentLng: input.origin.lng,
        safetyScore,
        status: 'active',
        shareCode,
        guardianEmails,
        guardianUids,
        startedAtMs: now,
        arrivedAtMs: null,
        updatedAtMs: now,
      };
    } catch (err) {
      throw new Error(formatFirestoreError(err, 'trip details'));
    }
  }

  const now = Date.now();
  const trip: TripSession = {
    id: `trip-${now}`,
    userId: user.uid,
    travelerName: user.displayName,
    originName: input.originName,
    destinationName: input.destinationName,
    originLat: input.origin.lat,
    originLng: input.origin.lng,
    destLat: input.destination.lat,
    destLng: input.destination.lng,
    currentLat: input.origin.lat,
    currentLng: input.origin.lng,
    safetyScore: input.safetyScore,
    status: 'active',
    shareCode,
    guardianEmails,
    guardianUids,
    startedAtMs: now,
    arrivedAtMs: null,
    updatedAtMs: now,
  };
  const current = readLocal<TripSession[]>(STORAGE_KEYS.trips, DEMO_PAST_TRIPS);
  writeLocal(STORAGE_KEYS.trips, [trip, ...current]);
  return trip;
}

export async function updateTripLocation(
  user: UserProfile,
  tripId: string,
  coords: LatLng,
): Promise<void> {
  if (isFirebaseConfigured && db && !user.isDemo) {
    await updateDoc(doc(db, 'trips', tripId), {
      currentLat: coords.lat,
      currentLng: coords.lng,
      updatedAt: serverTimestamp(),
    });
    return;
  }

  const current = readLocal<TripSession[]>(STORAGE_KEYS.trips, DEMO_PAST_TRIPS);
  writeLocal(
    STORAGE_KEYS.trips,
    current.map((t) =>
      t.id === tripId
        ? {
            ...t,
            currentLat: coords.lat,
            currentLng: coords.lng,
            updatedAtMs: Date.now(),
          }
        : t,
    ),
  );
}

export async function markTripArrived(
  user: UserProfile,
  tripId: string,
): Promise<void> {
  if (isFirebaseConfigured && db && !user.isDemo) {
    await updateDoc(doc(db, 'trips', tripId), {
      status: 'arrived',
      arrivedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        activeTripId: null,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if profile doc not initialized
    }
    return;
  }

  const now = Date.now();
  const current = readLocal<TripSession[]>(STORAGE_KEYS.trips, DEMO_PAST_TRIPS);
  writeLocal(
    STORAGE_KEYS.trips,
    current.map((t) =>
      t.id === tripId
        ? {
            ...t,
            status: 'arrived',
            currentLat: t.destLat,
            currentLng: t.destLng,
            arrivedAtMs: now,
            updatedAtMs: now,
          }
        : t,
    ),
  );
}

export async function cancelActiveTrip(
  user: UserProfile,
  tripId: string,
): Promise<void> {
  if (isFirebaseConfigured && db && !user.isDemo) {
    await updateDoc(doc(db, 'trips', tripId), {
      status: 'cancelled',
      arrivedAt: null,
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        activeTripId: null,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if profile doc not initialized
    }
    return;
  }

  const now = Date.now();
  const current = readLocal<TripSession[]>(STORAGE_KEYS.trips, DEMO_PAST_TRIPS);
  writeLocal(
    STORAGE_KEYS.trips,
    current.map((t) =>
      t.id === tripId
        ? {
            ...t,
            status: 'cancelled',
            arrivedAtMs: null,
            updatedAtMs: now,
          }
        : t,
    ),
  );
}

export async function findTripByShareCode(
  user: UserProfile,
  shareCode: string,
): Promise<TripSession | null> {
  const normalized = shareCode.trim().toUpperCase();
  if (!normalized) return null;

  if (isFirebaseConfigured && db && !user.isDemo) {
    // Query trips owned by the user or shared with their verified guardian email/uid
    try {
      const ownQuery = query(
        collection(db, 'trips'),
        where('userId', '==', user.uid),
        where('shareCode', '==', normalized),
        limit(1),
      );
      const ownSnap = await getDocs(ownQuery);
      if (!ownSnap.empty) {
        const d = ownSnap.docs[0];
        return mapTripDoc(d.id, d.data());
      }
    } catch {
      const fallbackOwnSnap = await getDocs(
        query(collection(db, 'trips'), where('userId', '==', user.uid)),
      );
      const match = fallbackOwnSnap.docs.find(
        (d) => String(d.data().shareCode || '').toUpperCase() === normalized,
      );
      if (match) return mapTripDoc(match.id, match.data());
    }

    try {
      const uidGuardianQuery = query(
        collection(db, 'trips'),
        where('guardianUids', 'array-contains', user.uid),
        where('shareCode', '==', normalized),
        limit(1),
      );
      const uidSnap = await getDocs(uidGuardianQuery);
      if (!uidSnap.empty) {
        const d = uidSnap.docs[0];
        return mapTripDoc(d.id, d.data());
      }
    } catch {
      // Continue to email guardian lookup
    }

    if (user.email) {
      try {
        const emailGuardianQuery = query(
          collection(db, 'trips'),
          where('guardianEmails', 'array-contains', user.email),
          where('shareCode', '==', normalized),
          limit(1),
        );
        const emailSnap = await getDocs(emailGuardianQuery);
        if (!emailSnap.empty) {
          const d = emailSnap.docs[0];
          return mapTripDoc(d.id, d.data());
        }
      } catch {
        // Ignore missing index or permission fallback
      }
    }
    return null;
  }

  const current = readLocal<TripSession[]>(STORAGE_KEYS.trips, DEMO_PAST_TRIPS);
  return current.find((t) => t.shareCode.toUpperCase() === normalized) || null;
}

export function subscribeSosAlerts(
  user: UserProfile,
  onChange: (alerts: SosAlert[]) => void,
): () => void {
  if (isFirebaseConfigured && db && !user.isDemo) {
    const q = query(
      collection(db, 'sosAlerts'),
      where('userId', '==', user.uid),
    );
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              userId: String(data.userId || ''),
              userName: String(data.userName || 'Traveler'),
              phone: String(data.phone || ''),
              tripId: (data.tripId as string | null) ?? null,
              latitude: Number(data.latitude || 0),
              longitude: Number(data.longitude || 0),
              address: String(data.address || ''),
              message: String(data.message || ''),
              status: (data.status === 'resolved' ? 'resolved' : 'active') as SosAlert['status'],
              guardianUids: Array.isArray(data.guardianUids)
                ? (data.guardianUids as string[])
                : [],
              guardianEmails: Array.isArray(data.guardianEmails)
                ? (data.guardianEmails as string[])
                : [],
              createdAtMs: tsToMs(data.createdAt),
              resolvedAtMs: data.resolvedAt ? tsToMs(data.resolvedAt) : null,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
          .slice(0, 15);
        onChange(items);
      },
      (err) => {
        console.warn('SOS alerts Firestore subscription error:', err);
      },
    );
  }

  const emit = () => {
    const alerts = readLocal<SosAlert[]>(STORAGE_KEYS.sos, []);
    onChange([...alerts].sort((a, b) => b.createdAtMs - a.createdAtMs));
  };
  emit();
  return subscribeDemo(emit);
}

export async function triggerSosAlert(
  user: UserProfile,
  guardians: GuardianContact[],
  input: {
    tripId: string | null;
    coords: LatLng;
    address: string;
    message: string;
  },
): Promise<SosAlert> {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const guardianEmails = guardians
    .map((g) => g.email?.trim() || '')
    .filter((e) => emailRegex.test(e))
    .slice(0, 10);
  const guardianUids = guardians
    .map((g) => g.guardianUid)
    .filter((id): id is string => Boolean(id))
    .slice(0, 10);

  if (isFirebaseConfigured && db && !user.isDemo) {
    const ref = await addDoc(collection(db, 'sosAlerts'), {
      userId: user.uid,
      userName: user.displayName.slice(0, 80),
      phone: user.phone.slice(0, 30),
      tripId: input.tripId,
      latitude: input.coords.lat,
      longitude: input.coords.lng,
      address: input.address.slice(0, 200),
      message: input.message.slice(0, 500),
      status: 'active',
      guardianUids,
      guardianEmails,
      createdAt: serverTimestamp(),
      resolvedAt: null,
    });

    if (input.tripId) {
      await updateDoc(doc(db, 'trips', input.tripId), {
        status: 'sos',
        currentLat: input.coords.lat,
        currentLng: input.coords.lng,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      id: ref.id,
      userId: user.uid,
      userName: user.displayName,
      phone: user.phone,
      tripId: input.tripId,
      latitude: input.coords.lat,
      longitude: input.coords.lng,
      address: input.address,
      message: input.message,
      status: 'active',
      guardianUids,
      guardianEmails,
      createdAtMs: Date.now(),
      resolvedAtMs: null,
    };
  }

  const now = Date.now();
  const alert: SosAlert = {
    id: `sos-${now}`,
    userId: user.uid,
    userName: user.displayName,
    phone: user.phone,
    tripId: input.tripId,
    latitude: input.coords.lat,
    longitude: input.coords.lng,
    address: input.address,
    message: input.message,
    status: 'active',
    guardianUids,
    guardianEmails,
    createdAtMs: now,
    resolvedAtMs: null,
  };
  const existing = readLocal<SosAlert[]>(STORAGE_KEYS.sos, []);
  writeLocal(STORAGE_KEYS.sos, [alert, ...existing]);
  return alert;
}

export async function resolveSosAlert(
  user: UserProfile,
  alertId: string,
  tripId: string | null,
): Promise<void> {
  if (isFirebaseConfigured && db && !user.isDemo) {
    await updateDoc(doc(db, 'sosAlerts', alertId), {
      status: 'resolved',
      resolvedAt: serverTimestamp(),
    });
    if (tripId) {
      await updateDoc(doc(db, 'trips', tripId), {
        status: 'active',
        updatedAt: serverTimestamp(),
      });
    }
    return;
  }

  const now = Date.now();
  const existing = readLocal<SosAlert[]>(STORAGE_KEYS.sos, []);
  writeLocal(
    STORAGE_KEYS.sos,
    existing.map((a) =>
      a.id === alertId ? { ...a, status: 'resolved', resolvedAtMs: now } : a,
    ),
  );
}
