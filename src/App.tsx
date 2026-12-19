import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Bell,
  CheckCircle2,
  LayoutDashboard,
  LogOut,
  Mail,
  Map as MapIcon,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Settings as SettingsIcon,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AlertsTab } from './components/AlertsTab';
import { DashboardTab } from './components/DashboardTab';
import { LandingPage } from './components/LandingPage';
import { LoginScreen } from './components/LoginScreen';
import { RoutesTab } from './components/RoutesTab';
import { SettingsTab } from './components/SettingsTab';
import { SosTab } from './components/SosTab';
import { TrackTab } from './components/TrackTab';
import { DEFAULT_CENTER } from './data/seedData';
import { getTranslations } from './i18n/translations';
import {
  addGuardianContact,
  cancelActiveTrip,
  confirmSafetyReport,
  createSafetyReport,
  deleteGuardianContact,
  findTripByShareCode,
  markTripArrived,
  resolveSafetyReport,
  resolveSosAlert,
  seedStarterCommunityAlerts,
  signOutUser,
  startSafeTrip,
  subscribeAuthUser,
  subscribeGuardians,
  subscribeSafetyReports,
  subscribeSosAlerts,
  subscribeUserTrips,
  triggerSosAlert,
  updateTripLocation,
} from './services/dataService';
import { isFirebaseConfigured } from './services/firebase';
import { haversineMeters, reverseGeocode } from './services/mapService';
import {
  buildGuardianEmailUri,
  buildGuardianSmsUri,
  buildWhatsAppUri,
  getCurrentLocation,
  getPlatformLabel,
  initNativeShell,
  openExternalUri,
  placePhoneCall,
  showLocalAlertNotification,
  subscribeAppResume,
  triggerSosHaptics,
  watchLiveLocation,
} from './services/platformService';
import {
  applyThemeToDocument,
  loadPreferences,
  savePreferences,
} from './services/preferencesService';
import type {
  AppPreferences,
  AppTab,
  GuardianContact,
  LatLng,
  SafetyReport,
  SosAlert,
  TripSession,
  UserProfile,
} from './types/saferoute';

export const App: React.FC = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [guestView, setGuestView] = useState<'landing' | 'login' | 'register'>(
    'landing',
  );
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [preferences, setPreferences] = useState<AppPreferences>(() =>
    loadPreferences(),
  );

  const [userLocation, setUserLocation] = useState<LatLng>(DEFAULT_CENTER);
  const [isLiveGps, setIsLiveGps] = useState(false);

  const [reports, setReports] = useState<SafetyReport[]>([]);
  const [guardians, setGuardians] = useState<GuardianContact[]>([]);
  const [trips, setTrips] = useState<TripSession[]>([]);
  const [sosAlerts, setSosAlerts] = useState<SosAlert[]>([]);

  const lastTripSyncRef = useRef<number>(0);
  const lastMovedAtRef = useRef<number>(Date.now());
  const lastMovedCoordsRef = useRef<LatLng>(DEFAULT_CENTER);
  const stationaryTriggeredTripRef = useRef<string | null>(null);
  const stationaryWarnedTripRef = useRef<string | null>(null);

  const [stationarySeconds, setStationarySeconds] = useState(0);
  const [stationaryModal, setStationaryModal] = useState<{
    minutes: number;
    address: string;
    coords: LatLng;
    tripId: string;
  } | null>(null);

  const latestLocRef = useRef<LatLng>(userLocation);
  latestLocRef.current = userLocation;
  const latestGuardiansRef = useRef<GuardianContact[]>(guardians);
  latestGuardiansRef.current = guardians;
  const latestPrefsRef = useRef<AppPreferences>(preferences);
  latestPrefsRef.current = preferences;

  const updatePreferences = (patch: Partial<AppPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  };

  useEffect(() => {
    applyThemeToDocument(preferences.theme);
    if (preferences.theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyThemeToDocument('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [preferences.theme]);

  const refreshGps = async () => {
    const loc = await getCurrentLocation(preferences.highAccuracyGps);
    setUserLocation(loc.coords);
    setIsLiveGps(loc.isLiveGps);
  };

  useEffect(() => {
    void initNativeShell();
    void refreshGps();

    const unsubResume = subscribeAppResume(() => {
      void refreshGps();
    });
    const unsubAuth = subscribeAuthUser((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => {
      unsubResume();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubReports = subscribeSafetyReports(user, setReports);
    const unsubGuardians = subscribeGuardians(user, setGuardians);
    const unsubTrips = subscribeUserTrips(user, setTrips);
    const unsubSos = subscribeSosAlerts(user, setSosAlerts);

    return () => {
      unsubReports();
      unsubGuardians();
      unsubTrips();
      unsubSos();
    };
  }, [user]);

  const activeTrip =
    trips.find((t) => t.status === 'active' || t.status === 'sos') ?? null;

  const resetStationaryMonitor = (coords: LatLng) => {
    lastMovedAtRef.current = Date.now();
    lastMovedCoordsRef.current = coords;
    stationaryWarnedTripRef.current = null;
    stationaryTriggeredTripRef.current = null;
    setStationarySeconds(0);
  };

  const triggerStationaryAutoAlert = async (
    trip: TripSession,
    coords: LatLng,
    minutesStopped: number,
  ) => {
    if (!user) return;
    stationaryTriggeredTripRef.current = trip.id;
    await triggerSosHaptics();
    const address = await reverseGeocode(coords);
    const currentGuardians = latestGuardiansRef.current;

    await triggerSosAlert(user, currentGuardians, {
      tripId: trip.id,
      coords,
      address,
      message: `[Auto-Stationary SOS] ${user.displayName} stopped moving for ${minutesStopped} min on trip to ${trip.destinationName}.`,
    });

    void showLocalAlertNotification(
      'SafeRoute Auto-SOS: Stopped Moving',
      `No travel movement for ${minutesStopped} min near ${address}. Alerting parents via SMS, WhatsApp, Email & Call.`,
    );

    if (currentGuardians[0]?.phone) {
      placePhoneCall(currentGuardians[0].phone);
    }

    setStationaryModal({
      minutes: minutesStopped,
      address,
      coords,
      tripId: trip.id,
    });
  };

  useEffect(() => {
    if (!user || !activeTrip) {
      setStationarySeconds(0);
      stationaryTriggeredTripRef.current = null;
      stationaryWarnedTripRef.current = null;
      return;
    }

    resetStationaryMonitor(latestLocRef.current);
    let stopWatch: (() => void) | undefined;

    void watchLiveLocation((coords) => {
      setUserLocation(coords);
      setIsLiveGps(true);

      const movedMeters = haversineMeters(lastMovedCoordsRef.current, coords);
      if (movedMeters >= 35) {
        resetStationaryMonitor(coords);
      }

      const now = Date.now();
      if (now - lastTripSyncRef.current > 2000) {
        lastTripSyncRef.current = now;
        void updateTripLocation(user, activeTrip.id, coords);
      }
    }, preferences.highAccuracyGps).then((cleanup) => {
      stopWatch = cleanup;
    });

    const timerId = window.setInterval(() => {
      const elapsedSec = Math.floor(
        (Date.now() - lastMovedAtRef.current) / 1000,
      );
      setStationarySeconds(elapsedSec);

      const prefs = latestPrefsRef.current;
      if (!prefs.autoAlertOnStop || activeTrip.status !== 'active') return;

      const thresholdSec = prefs.stationaryMinutes * 60;
      if (
        thresholdSec > 60 &&
        elapsedSec >= thresholdSec - 60 &&
        stationaryWarnedTripRef.current !== activeTrip.id
      ) {
        stationaryWarnedTripRef.current = activeTrip.id;
        void showLocalAlertNotification(
          'SafeRoute Inactivity Warning',
          `You have been stationary for ${prefs.stationaryMinutes - 1} min. Auto-SOS to parents triggers in 60s unless you move or tap I'm Safe.`,
        );
      }

      if (
        elapsedSec >= thresholdSec &&
        stationaryTriggeredTripRef.current !== activeTrip.id
      ) {
        void triggerStationaryAutoAlert(
          activeTrip,
          latestLocRef.current,
          prefs.stationaryMinutes,
        );
      }
    }, 1000);

    return () => {
      stopWatch?.();
      window.clearInterval(timerId);
    };
  }, [user, activeTrip?.id, preferences.highAccuracyGps]);

  if (!authReady) {
    return (
      <div className="app-viewport">
        <div
          className="app-shell"
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <ShieldCheck size={42} color="#10b981" />
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 10 }}>
            Loading SafeRoute...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    if (guestView === 'landing') {
      return (
        <LandingPage
          preferences={preferences}
          onUpdatePreferences={updatePreferences}
          onNavigateAuth={(mode) => setGuestView(mode)}
        />
      );
    }

    return (
      <LoginScreen
        initialMode={guestView === 'register' ? 'register' : 'login'}
        preferences={preferences}
        onUpdatePreferences={updatePreferences}
        onBackToLanding={() => setGuestView('landing')}
        onRegistered={() => setGuestView('login')}
      />
    );
  }

  const t = getTranslations(preferences.language);
  const isLiveBackend = isFirebaseConfigured && !user.isDemo;
  const activeSosCount = sosAlerts.filter((a) => a.status === 'active').length;

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: React.ReactNode;
    isSos?: boolean;
  }> = [
    { id: 'dashboard', label: t.navDashboard, icon: <LayoutDashboard size={18} /> },
    { id: 'routes', label: t.navRoutes, icon: <MapIcon size={18} /> },
    {
      id: 'sos',
      label: activeSosCount > 0 ? `${t.navSos} (LIVE)` : t.navSos,
      icon: (
        <AlertOctagon
          size={18}
          color={activeSosCount > 0 ? '#ef4444' : undefined}
        />
      ),
      isSos: true,
    },
    { id: 'alerts', label: t.navAlerts, icon: <Bell size={18} /> },
    { id: 'track', label: t.navTrack, icon: <CheckCircle2 size={18} /> },
    { id: 'settings', label: t.navSettings, icon: <SettingsIcon size={18} /> },
  ];

  const mobileNavItems = navItems.filter((item) => item.id !== 'settings');

  return (
    <div className="app-viewport">
      <div className="app-shell">
        {/* Top Unified App Bar */}
        <header className="app-header">
          <div className="brand-row">
            <div className="brand-badge">
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="brand-title">SAFEROUTE</div>
              <div className="brand-subtitle">
                {user.displayName} • {getPlatformLabel()}
              </div>
            </div>
          </div>

          <div className="header-actions">
            <span className={`status-pill ${isLiveBackend ? 'live' : 'demo'}`}>
              {isLiveBackend ? 'Firebase Live' : 'Demo Mode'}
            </span>
            <button
              type="button"
              className="icon-btn"
              title={t.navSettings}
              onClick={() => setActiveTab('settings')}
            >
              <SettingsIcon size={16} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title={t.signOut}
              onClick={() => signOutUser(user.isDemo)}
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        {/* Body: Left Sidebar (Desktop Web) + Scrollable Main Workspace */}
        <div className="app-body">
          <aside className="side-nav" aria-label="Sidebar Navigation">
            <div className="side-nav-list">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`side-nav-btn ${item.isSos ? 'sos-tab' : ''} ${
                    activeTab === item.id ? 'active' : ''
                  }`}
                  onClick={() => setActiveTab(item.id)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            <div className="side-nav-footer">
              <div>
                <strong>SafeRoute v1.0</strong>
              </div>
              <div>Unified Web &amp; Android UI • Firebase Project: saferoute-6a1bf</div>
            </div>
          </aside>

          <main className="main-scroll">
            {activeTab === 'dashboard' && (
              <DashboardTab
                user={user}
                userLocation={userLocation}
                isLiveGps={isLiveGps}
                reports={reports}
                guardians={guardians}
                trips={trips}
                sosAlerts={sosAlerts}
                activeTrip={activeTrip}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'routes' && (
              <RoutesTab
                userLocation={userLocation}
                isLiveGps={isLiveGps}
                reports={reports}
                activeTripExists={Boolean(activeTrip)}
                sectionTitle={t.safeRouteSuggestions}
                onRefreshGps={refreshGps}
                onStartTrip={async (payload) => {
                  await startSafeTrip(user, guardians, payload);
                  setActiveTab('track');
                }}
              />
            )}

            {activeTab === 'sos' && (
              <SosTab
                user={user}
                userLocation={userLocation}
                guardians={guardians}
                alerts={sosAlerts}
                activeTrip={activeTrip}
                useCountdown={preferences.sosCountdown}
                autoSirenOnSos={preferences.autoSirenOnSos}
                medicalSummary={
                  preferences.attachMedicalToSos
                    ? [
                        preferences.bloodGroup
                          ? `Blood: ${preferences.bloodGroup}`
                          : '',
                        preferences.homeAddress.trim()
                          ? `Home: ${preferences.homeAddress.trim()}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' • ')
                    : ''
                }
                sectionTitle={t.emergencyPreparedness}
                onTriggerSos={async (payload) => {
                  await triggerSosAlert(user, guardians, payload);
                }}
                onResolveSos={(alertId, tripId) =>
                  resolveSosAlert(user, alertId, tripId)
                }
                onAddGuardian={(input) => addGuardianContact(user, input)}
                onDeleteGuardian={(id) => deleteGuardianContact(user, id)}
              />
            )}

            {activeTab === 'alerts' && (
              <AlertsTab
                user={user}
                userLocation={userLocation}
                reports={reports}
                sectionTitle={t.communityAlerts}
                onCreateReport={(input) => createSafetyReport(user, input)}
                onConfirmReport={(report) => confirmSafetyReport(user, report)}
                onResolveReport={(id) => resolveSafetyReport(user, id)}
                onSeedCommunityAlerts={() =>
                  seedStarterCommunityAlerts(user, reports)
                }
              />
            )}

            {activeTab === 'track' && (
              <TrackTab
                user={user}
                userLocation={userLocation}
                trips={trips}
                reports={reports}
                activeTrip={activeTrip}
                defaultCheckInMinutes={preferences.defaultCheckInMinutes}
                autoAlertOnStop={preferences.autoAlertOnStop}
                stationaryMinutes={preferences.stationaryMinutes}
                stationarySeconds={stationarySeconds}
                guardianTitle={t.guardianLiveTracker}
                onMarkArrived={(tripId) => markTripArrived(user, tripId)}
                onCancelTrip={(tripId) => cancelActiveTrip(user, tripId)}
                onSimulateMove={async (coords) => {
                  setUserLocation(coords);
                  resetStationaryMonitor(coords);
                  if (activeTrip) {
                    await updateTripLocation(user, activeTrip.id, coords);
                  }
                }}
                onResetStationary={() => resetStationaryMonitor(userLocation)}
                onTriggerStationaryTest={async () => {
                  if (activeTrip) {
                    await triggerStationaryAutoAlert(
                      activeTrip,
                      userLocation,
                      preferences.stationaryMinutes,
                    );
                  }
                }}
                onPlanTrip={() => setActiveTab('routes')}
                onLookupTripCode={(code) => findTripByShareCode(user, code)}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsTab
                user={user}
                preferences={preferences}
                guardians={guardians}
                onUpdatePreferences={updatePreferences}
                onAddGuardian={(input) => addGuardianContact(user, input)}
                onDeleteGuardian={(id) => deleteGuardianContact(user, id)}
                onSignOut={() => signOutUser(user.isDemo)}
              />
            )}
          </main>
        </div>

        {/* Bottom Navigation Bar (Mobile Web & Android) */}
        <nav className="bottom-nav" aria-label="Mobile Navigation">
          {mobileNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${item.isSos ? 'sos-tab' : ''} ${
                activeTab === item.id ? 'active' : ''
              }`}
              onClick={() => setActiveTab(item.id)}
            >
              {item.icon}
              <span>{item.id === 'sos' && activeSosCount > 0 ? 'SOS!' : item.label}</span>
            </button>
          ))}
        </nav>

        {/* Auto-Stationary Emergency Dispatch Modal */}
        {stationaryModal && (() => {
          const phones = guardians.map((g) => g.phone);
          const emails = guardians
            .map((g) => g.email?.trim() || '')
            .filter((e) => e.includes('@'));
          const googleLink = `https://maps.google.com/?q=${stationaryModal.coords.lat},${stationaryModal.coords.lng}`;
          const osmLink = `https://www.openstreetmap.org/?mlat=${stationaryModal.coords.lat}&mlon=${stationaryModal.coords.lng}#map=16/${stationaryModal.coords.lat}/${stationaryModal.coords.lng}`;
          const msgBody = `AUTO-SOS ALERT! ${user.displayName} has stopped moving for ${stationaryModal.minutes} min. Live Location: ${stationaryModal.address} (${stationaryModal.coords.lat.toFixed(5)}, ${stationaryModal.coords.lng.toFixed(5)}). Map: ${googleLink} | ${osmLink}`;

          return (
            <div className="modal-backdrop">
              <div className="modal-sheet" style={{ borderTop: '4px solid #dc2626' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <AlertOctagon size={20} color="#dc2626" />
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#dc2626' }}>
                      No Movement for {stationaryModal.minutes} Minutes!
                    </h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setStationaryModal(null);
                      resetStationaryMonitor(userLocation);
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>

                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  An automatic SOS alert has been logged with your live location:{' '}
                  <strong>{stationaryModal.address}</strong>. Notify parents
                  immediately:
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-safe btn-sm"
                    onClick={() => {
                      if (guardians[0]?.phone) {
                        placePhoneCall(guardians[0].phone);
                      }
                    }}
                  >
                    <PhoneCall size={14} />
                    Call Parent
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ background: '#16a34a', color: '#fff' }}
                    onClick={() =>
                      openExternalUri(
                        buildWhatsAppUri(guardians[0]?.phone || '', msgBody),
                      )
                    }
                  >
                    <MessageCircle size={14} />
                    WhatsApp Parent
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() =>
                      openExternalUri(buildGuardianSmsUri(phones, msgBody))
                    }
                  >
                    <MessageSquare size={14} />
                    Send SMS
                  </button>
                  <button
                    type="button"
                    className="btn btn-blue btn-sm"
                    onClick={() =>
                      openExternalUri(
                        buildGuardianEmailUri(
                          emails,
                          `AUTO-SOS: ${user.displayName} stopped moving for ${stationaryModal.minutes} min`,
                          msgBody,
                        ),
                      )
                    }
                  >
                    <Mail size={14} />
                    Send Email
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setStationaryModal(null);
                    resetStationaryMonitor(userLocation);
                  }}
                >
                  <CheckCircle2 size={16} color="#059669" />
                  I Am Safe — Reset Timer
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

export default App;
