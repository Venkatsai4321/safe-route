import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  Navigation,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  StepForward,
  Timer,
  XCircle,
} from 'lucide-react';
import {
  formatDistance,
  formatDuration,
  haversineMeters,
} from '../services/mapService';
import { shareSafetyMessage } from '../services/platformService';
import type {
  LatLng,
  SafetyReport,
  TripSession,
  UserProfile,
} from '../types/saferoute';
import { MapView } from './MapView';

interface TrackTabProps {
  user: UserProfile;
  userLocation: LatLng;
  trips: TripSession[];
  reports: SafetyReport[];
  activeTrip: TripSession | null;
  defaultCheckInMinutes?: 15 | 30;
  autoAlertOnStop?: boolean;
  stationaryMinutes?: 10 | 15 | 20 | 30;
  stationarySeconds?: number;
  guardianTitle?: string;
  onMarkArrived: (tripId: string) => Promise<void>;
  onCancelTrip: (tripId: string) => Promise<void>;
  onSimulateMove: (coords: LatLng) => Promise<void>;
  onResetStationary: () => void;
  onTriggerStationaryTest: () => Promise<void>;
  onPlanTrip: () => void;
  onLookupTripCode: (code: string) => Promise<TripSession | null>;
}

export const TrackTab: React.FC<TrackTabProps> = ({
  user,
  userLocation,
  trips,
  reports,
  activeTrip,
  defaultCheckInMinutes = 15,
  autoAlertOnStop = true,
  stationaryMinutes = 15,
  stationarySeconds = 0,
  guardianTitle = 'Guardian Live Tracker',
  onMarkArrived,
  onCancelTrip,
  onSimulateMove,
  onResetStationary,
  onTriggerStationaryTest,
  onPlanTrip,
  onLookupTripCode,
}) => {
  const [arrivedBannerTrip, setArrivedBannerTrip] =
    useState<TripSession | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [lookupCode, setLookupCode] = useState('');
  const [guardianTrackedTrip, setGuardianTrackedTrip] =
    useState<TripSession | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [marking, setMarking] = useState(false);

  const [checkInMinutes, setCheckInMinutes] = useState<15 | 30>(
    defaultCheckInMinutes,
  );
  const [nextCheckInAt, setNextCheckInAt] = useState<number | null>(null);
  const [lastCheckInAt, setLastCheckInAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Pre-fill lookup code if opened via ?trip=SR-XXXX link
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get('trip');
    if (codeFromUrl) {
      setLookupCode(codeFromUrl.toUpperCase());
      void runLookup(codeFromUrl);
    }
  }, []);

  useEffect(() => {
    if (!activeTrip) {
      setNextCheckInAt(null);
      return;
    }
    setNextCheckInAt(
      (prev) => prev ?? Date.now() + checkInMinutes * 60 * 1000,
    );
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTrip?.id]);

  const handleConfirmCheckIn = () => {
    const now = Date.now();
    setLastCheckInAt(now);
    setNextCheckInAt(now + checkInMinutes * 60 * 1000);
  };

  const analytics = useMemo(() => {
    const avgScore =
      trips.length > 0
        ? Math.round(
            trips.reduce((sum, t) => sum + t.safetyScore, 0) / trips.length,
          )
        : 95;
    const arrivedCount = trips.filter((t) => t.status === 'arrived').length;
    const safeArrivalRate =
      trips.length > 0 ? Math.round((arrivedCount / trips.length) * 100) : 100;

    const activeReports = reports.filter((r) => r.status === 'active');
    const activeHazards = activeReports.filter(
      (r) => r.category !== 'safe_haven',
    ).length;
    const safeHavens = activeReports.filter(
      (r) => r.category === 'safe_haven',
    ).length;
    const resolvedCount = reports.filter((r) => r.status === 'resolved').length;
    const totalConfirmations = reports.reduce(
      (sum, r) => sum + r.confirmations,
      0,
    );

    const totalForShare = Math.max(1, activeReports.length);
    const categoryCounts = [
      {
        label: 'Poor Lighting',
        count: activeReports.filter((r) => r.category === 'lighting').length,
        color: '#f59e0b',
      },
      {
        label: 'Accidents',
        count: activeReports.filter((r) => r.category === 'accident').length,
        color: '#ef4444',
      },
      {
        label: 'Crime / Harassment',
        count: activeReports.filter(
          (r) => r.category === 'crime' || r.category === 'harassment',
        ).length,
        color: '#dc2626',
      },
      {
        label: 'Road Hazards',
        count: activeReports.filter((r) => r.category === 'hazard').length,
        color: '#8b5cf6',
      },
      {
        label: 'Safe Havens',
        count: safeHavens,
        color: '#10b981',
      },
    ].map((item) => ({
      ...item,
      pct: Math.round((item.count / totalForShare) * 100),
    }));

    return {
      avgScore,
      safeArrivalRate,
      activeHazards,
      safeHavens,
      resolvedCount,
      totalConfirmations,
      categoryCounts,
    };
  }, [trips, reports]);

  const handleArrive = async () => {
    if (!activeTrip) return;
    setMarking(true);
    try {
      await onMarkArrived(activeTrip.id);
      setArrivedBannerTrip({
        ...activeTrip,
        status: 'arrived',
        arrivedAtMs: Date.now(),
      });
    } finally {
      setMarking(false);
    }
  };

  const handleCancel = async () => {
    if (!activeTrip) return;
    setMarking(true);
    try {
      await onCancelTrip(activeTrip.id);
    } finally {
      setMarking(false);
    }
  };

  const handleSimulateStep = async () => {
    if (!activeTrip) return;
    const nextLat =
      userLocation.lat + (activeTrip.destLat - userLocation.lat) * 0.25;
    const nextLng =
      userLocation.lng + (activeTrip.destLng - userLocation.lng) * 0.25;
    await onSimulateMove({ lat: nextLat, lng: nextLng });
  };

  const handleShareTrip = async (trip: TripSession) => {
    const url = `${window.location.origin}/?trip=${trip.shareCode}`;
    const result = await shareSafetyMessage(
      'Track My SafeRoute Trip',
      `${user.displayName} is traveling to ${trip.destinationName} (Safety Score: ${trip.safetyScore}%). Track code: ${trip.shareCode}`,
      url,
    );
    setShareNote(
      result === 'copied'
        ? `Share code ${trip.shareCode} & tracking link copied!`
        : 'Tracking invite shared with guardians.',
    );
  };

  const handleCopyShareCode = async (code: string) => {
    const res = await shareSafetyMessage('SafeRoute Share Code', code);
    setShareNote(
      res === 'copied'
        ? `Copied trip code ${code} to clipboard.`
        : `Share code: ${code}`,
    );
  };

  const runLookup = async (codeValue: string) => {
    const cleaned = codeValue.trim();
    if (!cleaned) return;
    setLookupError(null);
    setLookupLoading(true);
    try {
      const found = await onLookupTripCode(cleaned);
      if (!found) {
        setGuardianTrackedTrip(null);
        setLookupError(
          'No matching trip found for that code (or guardian permission required).',
        );
        return;
      }
      setGuardianTrackedTrip(found);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await runLookup(lookupCode);
  };

  const latestArrived =
    arrivedBannerTrip ||
    (!activeTrip ? trips.find((t) => t.status === 'arrived') ?? null : null);

  return (
    <div className="tab-two-col">
      {/* Left Column: Active Live Trip Card OR Safe Arrival Verified Card */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {activeTrip ? (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <div>
                <span className="score-pill safe">
                  <Navigation size={12} />
                  Live Tracking Active
                </span>
                <h2 className="card-title" style={{ marginTop: 6 }}>
                  To: {activeTrip.destinationName}
                </h2>
                <p className="card-subtitle">
                  From {activeTrip.originName}
                </p>
              </div>
              <span className="score-pill safe">
                {activeTrip.safetyScore}% Safe
              </span>
            </div>

            {/* Share Code Pill Bar */}
            <div
              style={{
                background: 'var(--bg-muted)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 12,
                padding: '8px 12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ fontSize: 12 }}>
                <span style={{ color: 'var(--text-muted)' }}>Share Code: </span>
                <strong style={{ letterSpacing: 0.6 }}>{activeTrip.shareCode}</strong>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleCopyShareCode(activeTrip.shareCode)}
              >
                <Copy size={12} />
                Copy
              </button>
            </div>

            <div className="sos-map-wrap">
              <MapView
                center={{ lat: userLocation.lat, lng: userLocation.lng }}
                userLocation={userLocation}
                origin={{ lat: activeTrip.originLat, lng: activeTrip.originLng }}
                destination={{ lat: activeTrip.destLat, lng: activeTrip.destLng }}
                topBadge={
                  <span className="map-badge">
                    Live GPS: {userLocation.lat.toFixed(4)},{' '}
                    {userLocation.lng.toFixed(4)}
                  </span>
                }
              />
            </div>

            {/* Trip Progress & Remaining Distance/Time */}
            {(() => {
              const totalMeters = Math.max(
                100,
                haversineMeters(
                  { lat: activeTrip.originLat, lng: activeTrip.originLng },
                  { lat: activeTrip.destLat, lng: activeTrip.destLng },
                ),
              );
              const remainingMeters = haversineMeters(userLocation, {
                lat: activeTrip.destLat,
                lng: activeTrip.destLng,
              });
              const progressPct = Math.max(
                4,
                Math.min(
                  99,
                  Math.round(
                    ((totalMeters - remainingMeters) / totalMeters) * 100,
                  ),
                ),
              );
              const estRemainingSecs = Math.max(
                60,
                Math.round(remainingMeters / 8.5),
              );
              const elapsedMins = Math.max(
                1,
                Math.round((nowMs - activeTrip.startedAtMs) / 60000),
              );

              return (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        color: 'var(--text-muted)',
                      }}
                    >
                      <span>Trip Progress ({progressPct}%)</span>
                      <span>Elapsed: {elapsedMins}m</span>
                    </div>
                    <div
                      style={{
                        height: 8,
                        borderRadius: 999,
                        background: 'var(--bg-muted)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${progressPct}%`,
                          height: '100%',
                          background: 'linear-gradient(90deg, #2563eb, #10b981)',
                          borderRadius: 999,
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 8,
                    }}
                  >
                    <div className="info-box" style={{ textAlign: 'center', padding: 8 }}>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        Remaining Distance
                      </span>
                      <strong style={{ fontSize: 14 }}>
                        {formatDistance(remainingMeters)}
                      </strong>
                    </div>
                    <div className="info-box" style={{ textAlign: 'center', padding: 8 }}>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        Est. Time Left
                      </span>
                      <strong style={{ fontSize: 14 }}>
                        {formatDuration(estRemainingSecs)}
                      </strong>
                    </div>
                  </div>
                </>
              );
            })()}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleShareTrip(activeTrip)}
              >
                <Share2 size={14} />
                Share Link
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleSimulateStep}
                title="Advance test GPS position toward destination"
              >
                <StepForward size={14} color="#2563eb" />
                Advance Step
              </button>
              <button
                type="button"
                className="btn btn-safe btn-sm"
                disabled={marking}
                onClick={handleArrive}
              >
                <CheckCircle2 size={15} />
                {marking ? 'Updating...' : 'Arrived Safely'}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={marking}
                onClick={handleCancel}
              >
                <XCircle size={14} color="#dc2626" />
                End Trip
              </button>
            </div>

            {shareNote && (
              <div
                style={{
                  fontSize: 12,
                  color: '#065f46',
                  background: '#ecfdf5',
                  padding: '8px 10px',
                  borderRadius: 10,
                }}
              >
                {shareNote}
              </div>
            )}

            {/* Safe Check-In Timer */}
            <div
              style={{
                background: 'var(--bg-muted)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 12,
                padding: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Timer size={14} color="#2563eb" />
                  Safe Check-In:{' '}
                  {nextCheckInAt
                    ? nextCheckInAt > nowMs
                      ? `${Math.ceil((nextCheckInAt - nowMs) / 60000)}m left`
                      : 'Check-In Due!'
                    : `${checkInMinutes}m`}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {lastCheckInAt
                    ? `Last verified ${new Date(lastCheckInAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'Tap to confirm you are safe'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    const next = checkInMinutes === 15 ? 30 : 15;
                    setCheckInMinutes(next);
                    setNextCheckInAt(Date.now() + next * 60 * 1000);
                  }}
                >
                  {checkInMinutes}m
                </button>
                <button
                  type="button"
                  className="btn btn-blue btn-sm"
                  onClick={handleConfirmCheckIn}
                >
                  I&apos;m Safe
                </button>
              </div>
            </div>

            {/* Stationary Stop Auto-SOS Monitor */}
            <div
              style={{
                background:
                  stationarySeconds >= stationaryMinutes * 60 - 60
                    ? 'rgba(239, 68, 68, 0.1)'
                    : 'var(--bg-muted)',
                border: `1px solid ${
                  stationarySeconds >= stationaryMinutes * 60 - 60
                    ? 'rgba(239, 68, 68, 0.4)'
                    : 'var(--border-subtle)'
                }`,
                borderRadius: 12,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>
                    Stop-Travel Monitor ({autoAlertOnStop ? 'ON' : 'OFF'})
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Idle {String(Math.floor(stationarySeconds / 60)).padStart(2, '0')}:
                    {String(stationarySeconds % 60).padStart(2, '0')} /{' '}
                    {String(stationaryMinutes).padStart(2, '0')}:00 • Alerts Email,
                    SMS, WhatsApp &amp; Call
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ flex: 1 }}
                  onClick={onResetStationary}
                >
                  I&apos;m Moving (Reset)
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => void onTriggerStationaryTest()}
                >
                  Test Auto-Alert
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            className="card"
            style={{
              textAlign: 'center',
              padding: '24px 16px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div
              style={{
                width: 78,
                height: 78,
                borderRadius: '50%',
                background: '#d1fae5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 10px 24px rgba(16, 185, 129, 0.25)',
              }}
            >
              <CheckCircle2 size={46} color="#059669" />
            </div>
            <h2 className="card-title" style={{ fontSize: 18 }}>
              {latestArrived ? 'Safe Arrival Confirmed' : 'Ready for Safe Travel'}
            </h2>
            <p
              className="card-subtitle"
              style={{ maxWidth: 300, lineHeight: 1.45 }}
            >
              {latestArrived
                ? `Reached ${latestArrived.destinationName} with a ${latestArrived.safetyScore}% route safety score. Guardians stay informed.`
                : 'Pick a destination on the Routes tab and tap Start Safe Trip to share real-time progress with guardians.'}
            </p>
            <button
              type="button"
              className="btn btn-safe btn-sm"
              onClick={onPlanTrip}
              style={{ marginTop: 4 }}
            >
              <Navigation size={15} />
              Start a Safe Trip
            </button>
          </div>
        )}

        {/* Recent Trips */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="card-title">Recent Trips</h2>
          {trips.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
              No completed trips yet.
            </p>
          ) : (
            trips.slice(0, 5).map((trip) => (
              <div
                key={trip.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--bg-muted)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {trip.destinationName}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      marginTop: 2,
                    }}
                  >
                    <Clock size={11} />
                    {new Date(trip.startedAtMs).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    • Code {trip.shareCode} • {trip.status.toUpperCase()}
                  </div>
                </div>
                <span
                  className={`score-pill ${
                    trip.status === 'sos' ? 'high_risk' : 'safe'
                  }`}
                >
                  <ShieldCheck size={12} />
                  {trip.safetyScore}%
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right Column: Guardian Live Tracker (with Map!) + Safety Insights */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div>
              <h2 className="card-title">{guardianTitle}</h2>
              <p className="card-subtitle">
                Enter a traveler&apos;s share code (e.g., SR-9521)
              </p>
            </div>
            {trips[0] && (
              <button
                type="button"
                className="chip"
                onClick={() => {
                  setLookupCode(trips[0].shareCode);
                  void runLookup(trips[0].shareCode);
                }}
              >
                Try {trips[0].shareCode}
              </button>
            )}
          </div>

          <form onSubmit={handleLookup} style={{ display: 'flex', gap: 8 }}>
            <input
              className="input-field"
              placeholder="SR-9521"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={lookupLoading}
            >
              <Search size={14} />
              {lookupLoading ? '...' : 'Track'}
            </button>
          </form>

          {lookupError && (
            <div style={{ fontSize: 12, color: '#b91c1c' }}>{lookupError}</div>
          )}

          {guardianTrackedTrip && (
            <div
              style={{
                background: 'var(--bg-muted)',
                border: '1px solid var(--border-input)',
                borderRadius: 12,
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <strong style={{ fontSize: 14 }}>
                    {guardianTrackedTrip.travelerName}
                  </strong>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    To: {guardianTrackedTrip.destinationName}
                  </div>
                </div>
                <span
                  className={`score-pill ${
                    guardianTrackedTrip.status === 'sos' ? 'high_risk' : 'safe'
                  }`}
                >
                  {guardianTrackedTrip.status.toUpperCase()}
                </span>
              </div>

              <div className="sos-map-wrap">
                <MapView
                  center={{
                    lat: guardianTrackedTrip.currentLat,
                    lng: guardianTrackedTrip.currentLng,
                  }}
                  userLocation={{
                    lat: guardianTrackedTrip.currentLat,
                    lng: guardianTrackedTrip.currentLng,
                  }}
                  origin={{
                    lat: guardianTrackedTrip.originLat,
                    lng: guardianTrackedTrip.originLng,
                  }}
                  destination={{
                    lat: guardianTrackedTrip.destLat,
                    lng: guardianTrackedTrip.destLng,
                  }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 11,
                  color: 'var(--text-muted)',
                }}
              >
                <span>
                  GPS: {guardianTrackedTrip.currentLat.toFixed(4)},{' '}
                  {guardianTrackedTrip.currentLng.toFixed(4)} • Safety:{' '}
                  {guardianTrackedTrip.safetyScore}%
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => void runLookup(guardianTrackedTrip.shareCode)}
                >
                  <RefreshCw size={12} />
                  Refresh
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Safety Insights & Analytics Card */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={17} color="#2563eb" />
              <div>
                <h2 className="card-title">Safety Insights</h2>
                <p className="card-subtitle">
                  Live trip &amp; community corridor analytics
                </p>
              </div>
            </div>
            <span className="score-pill safe">
              {analytics.safeArrivalRate}% Safe Arrivals
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 8,
            }}
          >
            <div className="info-box" style={{ alignItems: 'center', textAlign: 'center', padding: 8 }}>
              <strong style={{ fontSize: 16, color: '#059669' }}>
                {analytics.avgScore}%
              </strong>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Avg Safety
              </span>
            </div>
            <div className="info-box" style={{ alignItems: 'center', textAlign: 'center', padding: 8 }}>
              <strong style={{ fontSize: 16 }}>{trips.length}</strong>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Trips
              </span>
            </div>
            <div className="info-box" style={{ alignItems: 'center', textAlign: 'center', padding: 8 }}>
              <strong style={{ fontSize: 16, color: '#dc2626' }}>
                {analytics.activeHazards}
              </strong>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Hazards
              </span>
            </div>
            <div className="info-box" style={{ alignItems: 'center', textAlign: 'center', padding: 8 }}>
              <strong style={{ fontSize: 16, color: '#059669' }}>
                {analytics.safeHavens}
              </strong>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                Safe Havens
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {analytics.categoryCounts.map((item) => (
              <div key={item.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 11.5,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>{item.label}</span>
                  <span>
                    <strong>{item.count}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)' }}>
                      ({item.pct}%)
                    </span>
                  </span>
                </div>
                <div
                  style={{
                    height: 8,
                    borderRadius: 999,
                    background: 'var(--bg-muted)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${item.count > 0 ? Math.max(6, item.pct) : 0}%`,
                      height: '100%',
                      background: item.color,
                      borderRadius: 999,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              paddingTop: 8,
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 11,
              color: 'var(--text-muted)',
            }}
          >
            <span>Community Verifications: {analytics.totalConfirmations}</span>
            <span>Resolved Reports: {analytics.resolvedCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
