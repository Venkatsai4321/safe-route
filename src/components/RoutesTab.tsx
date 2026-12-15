import React, { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  Bike,
  Car,
  Crosshair,
  Footprints,
  MapPin,
  Moon,
  Navigation,
  Route as RouteIcon,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  estimateTravelModes,
  fetchCandidateRoutes,
  findNearestSafeHaven,
  formatDistance,
  formatDuration,
  reverseGeocode,
  searchPlaces,
} from '../services/mapService';
import type {
  GeocodedPlace,
  LatLng,
  RouteOption,
  SafetyReport,
} from '../types/saferoute';
import { MapView } from './MapView';

interface RoutesTabProps {
  userLocation: LatLng;
  isLiveGps: boolean;
  reports: SafetyReport[];
  activeTripExists: boolean;
  sectionTitle?: string;
  onRefreshGps: () => Promise<void>;
  onStartTrip: (payload: {
    originName: string;
    destinationName: string;
    origin: LatLng;
    destination: LatLng;
    safetyScore: number;
  }) => Promise<void>;
}

export const RoutesTab: React.FC<RoutesTabProps> = ({
  userLocation,
  isLiveGps,
  reports,
  activeTripExists,
  sectionTitle = 'Safe Route Suggestions',
  onRefreshGps,
  onStartTrip,
}) => {
  const [origin, setOrigin] = useState<LatLng>(userLocation);
  const [originName, setOriginName] = useState('Current Location (GPS)');
  const [destination, setDestination] = useState<LatLng>({
    lat: 13.0495,
    lng: 80.0955,
  });
  const [destinationName, setDestinationName] = useState(
    'Poonamallee High Road Hub',
  );
  const [queryText, setQueryText] = useState('');
  const [suggestions, setSuggestions] = useState<GeocodedPlace[]>([]);
  const [searching, setSearching] = useState(false);

  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [startingTrip, setStartingTrip] = useState(false);
  const [tripError, setTripError] = useState<string | null>(null);
  const [nightMode, setNightMode] = useState<boolean>(() => {
    const hour = new Date().getHours();
    return hour >= 18 || hour < 6;
  });

  useEffect(() => {
    setOrigin(userLocation);
  }, [userLocation.lat, userLocation.lng]);

  useEffect(() => {
    let cancelled = false;
    setLoadingRoutes(true);
    void fetchCandidateRoutes(origin, destination, reports, nightMode).then(
      (opts) => {
        if (cancelled) return;
        setRoutes(opts);
        setSelectedRouteId((prev) =>
          opts.some((o) => o.id === prev) ? prev : (opts[0]?.id ?? null),
        );
        setLoadingRoutes(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [
    origin.lat,
    origin.lng,
    destination.lat,
    destination.lng,
    reports,
    nightMode,
  ]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (queryText.trim().length < 2) return;
    setSearching(true);
    const results = await searchPlaces(queryText);
    setSuggestions(results);
    setSearching(false);
  };

  const handleSelectPlace = (place: GeocodedPlace) => {
    setDestination({ lat: place.lat, lng: place.lng });
    setDestinationName(place.shortName);
    setQueryText(place.shortName);
    setSuggestions([]);
  };

  const handleMapClick = async (coords: LatLng) => {
    setDestination(coords);
    setDestinationName('Selected Pin...');
    const addr = await reverseGeocode(coords);
    setDestinationName(addr);
  };

  const handleUseMyGps = async () => {
    await onRefreshGps();
    const addr = await reverseGeocode(userLocation);
    setOrigin(userLocation);
    setOriginName(addr || 'Current GPS Location');
  };

  const selectedRoute =
    routes.find((r) => r.id === selectedRouteId) ?? routes[0] ?? null;

  const nearestSafeHaven = findNearestSafeHaven(origin, reports);

  const handleRouteToSafeHaven = () => {
    if (!nearestSafeHaven) return;
    setDestination({
      lat: nearestSafeHaven.report.latitude,
      lng: nearestSafeHaven.report.longitude,
    });
    setDestinationName(nearestSafeHaven.report.title);
    setQueryText(nearestSafeHaven.report.title);
    setSuggestions([]);
  };

  const handleSwapEndpoints = () => {
    setOrigin(destination);
    setDestination(origin);
    setOriginName(destinationName);
    setDestinationName(originName);
  };

  const handleStart = async () => {
    if (!selectedRoute) return;
    setTripError(null);
    setStartingTrip(true);
    try {
      await onStartTrip({
        originName,
        destinationName,
        origin,
        destination,
        safetyScore: selectedRoute.safetyScore,
      });
    } catch (err) {
      setTripError(
        err instanceof Error ? err.message : 'Could not save trip details.',
      );
    } finally {
      setStartingTrip(false);
    }
  };

  return (
    <div className="tab-split">
      {/* Left Panel on Desktop / Below Map on Mobile */}
      <div className="split-panel-col">
        {/* Origin & Destination Card */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12,
            color: 'var(--text-secondary)',
            background: 'var(--bg-muted)',
            padding: '8px 10px',
            borderRadius: 10,
            border: '1px solid var(--border-subtle)',
          }}
        >
          <MapPin size={15} color="var(--text-primary)" />
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>From:</span>
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {originName}
          </span>
        </div>

        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={15}
              color="#64748b"
              style={{ position: 'absolute', left: 11, top: 12 }}
            />
            <input
              className="input-field"
              style={{ paddingLeft: 34, fontSize: 13 }}
              placeholder={`Destination: ${destinationName}`}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={searching}
          >
            {searching ? '...' : 'Find'}
          </button>
        </form>

        {/* Quick Safety Actions: Night Mode, Nearest Safe Haven, Swap */}
        <div className="chip-row" style={{ paddingBottom: 0 }}>
          <button
            type="button"
            className={`chip ${nightMode ? 'active' : ''}`}
            onClick={() => setNightMode((v) => !v)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <Moon size={12} />
            {nightMode ? 'Night Safety ON' : 'Night Mode'}
          </button>
          {nearestSafeHaven && (
            <button
              type="button"
              className="chip"
              onClick={handleRouteToSafeHaven}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <Shield size={12} color="#059669" />
              Safe Haven ({formatDistance(nearestSafeHaven.distanceMeters)})
            </button>
          )}
          <button
            type="button"
            className="chip"
            onClick={handleSwapEndpoints}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <ArrowUpDown size={12} />
            Swap
          </button>
        </div>

        {suggestions.length > 0 && (
          <div
            style={{
              border: '1px solid var(--border-input)',
              borderRadius: 12,
              overflow: 'hidden',
              background: 'var(--bg-surface)',
            }}
          >
            {suggestions.map((s, idx) => (
              <button
                key={`${s.lat}-${s.lng}-${idx}`}
                type="button"
                onClick={() => handleSelectPlace(s)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '9px 12px',
                  border: 'none',
                  borderBottom:
                    idx < suggestions.length - 1
                      ? '1px solid var(--border-subtle)'
                      : 'none',
                  background: 'var(--bg-surface)',
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {s.shortName}
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  {s.displayName}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Safe Route Suggestions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h2 className="card-title">{sectionTitle}</h2>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
            {loadingRoutes ? 'Scoring routes...' : `${routes.length} routes analyzed`}
          </span>
        </div>

        {routes.map((route) => {
          const isSelected = route.id === selectedRoute?.id;
          return (
            <div
              key={route.id}
              onClick={() => setSelectedRouteId(route.id)}
              className="card"
              style={{
                cursor: 'pointer',
                borderColor: isSelected ? 'var(--brand-blue)' : 'var(--border-subtle)',
                borderWidth: isSelected ? 2 : 1,
                padding: 13,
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {route.riskTier === 'safe' ? (
                    <ShieldCheck size={18} color="#059669" />
                  ) : (
                    <ShieldAlert
                      size={18}
                      color={
                        route.riskTier === 'moderate' ? '#d97706' : '#dc2626'
                      }
                    />
                  )}
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>
                      {route.label}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      {formatDuration(route.durationSeconds)} •{' '}
                      {formatDistance(route.distanceMeters)}
                    </div>
                  </div>
                </div>

                <span className={`score-pill ${route.riskTier}`}>
                  {route.safetyScore}% Safe
                </span>
              </div>

              <div
                style={{
                  marginTop: 8,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 11,
                  color: 'var(--text-muted)',
                }}
              >
                <span>
                  {route.nearbyIncidents.length === 0
                    ? 'No active hazards nearby'
                    : `${route.nearbyIncidents.length} active alert(s) on corridor`}
                </span>
                <span>{route.safeHavensCount} safe haven(s)</span>
              </div>
            </div>
          );
        })}

        {selectedRoute && (() => {
          const modes = estimateTravelModes(
            selectedRoute.distanceMeters,
            selectedRoute.durationSeconds,
          );
          return (
            <>
              <div
                className="card"
                style={{
                  background: 'var(--bg-muted)',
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
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <RouteIcon size={16} color="#2563eb" />
                    <strong style={{ fontSize: 13 }}>
                      Selected Route Travel Details
                    </strong>
                  </div>
                  <span className={`score-pill ${selectedRoute.riskTier}`}>
                    {selectedRoute.safetyScore}% Safe
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 8,
                  }}
                >
                  <div className="info-box" style={{ textAlign: 'center', padding: 8 }}>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      Distance
                    </span>
                    <strong style={{ fontSize: 14 }}>
                      {formatDistance(selectedRoute.distanceMeters)}
                    </strong>
                  </div>
                  <div className="info-box" style={{ textAlign: 'center', padding: 8 }}>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      Time Needed
                    </span>
                    <strong style={{ fontSize: 14 }}>
                      {formatDuration(selectedRoute.durationSeconds)}
                    </strong>
                  </div>
                  <div className="info-box" style={{ textAlign: 'center', padding: 8 }}>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      Est. Arrival
                    </span>
                    <strong style={{ fontSize: 14 }}>{modes.etaClock}</strong>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 6,
                    fontSize: 11,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Car size={13} color="#2563eb" />
                    Cab: <strong>{modes.driveLabel}</strong>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Bike size={13} color="#059669" />
                    Bike: <strong>{modes.twoWheelerLabel}</strong>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Footprints size={13} color="#f59e0b" />
                    Walk: <strong>{modes.walkLabel}</strong>
                  </span>
                </div>
              </div>

              {tripError && (
                <div
                  style={{
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#991b1b',
                    padding: '9px 11px',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                >
                  {tripError}
                </div>
              )}

              <button
                type="button"
                className="btn btn-safe"
                disabled={startingTrip || activeTripExists}
                onClick={handleStart}
              >
                <Navigation size={17} />
                {activeTripExists
                  ? 'Trip Active — Open Track Tab'
                  : startingTrip
                    ? 'Starting Safe Trip...'
                    : `Start Safe Trip (${formatDistance(selectedRoute.distanceMeters)} • ${formatDuration(selectedRoute.durationSeconds)})`}
              </button>
            </>
          );
        })()}
        </div>
      </div>

      {/* Map Hero (Right Column on Desktop / Top on Mobile) */}
      <div className="split-map-col">
        <MapView
          center={origin}
          userLocation={userLocation}
          origin={origin}
          destination={destination}
          routes={routes}
          selectedRouteId={selectedRoute?.id ?? null}
          reports={reports.filter((r) => r.status === 'active')}
          onMapClick={handleMapClick}
          onSelectRoute={setSelectedRouteId}
          topBadge={
            <>
              <span className="map-badge">
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: isLiveGps ? '#34d399' : '#fbbf24',
                  }}
                />
                {selectedRoute
                  ? `${formatDistance(selectedRoute.distanceMeters)} • ${formatDuration(selectedRoute.durationSeconds)} • ${selectedRoute.safetyScore}% Safe`
                  : isLiveGps
                    ? 'Live GPS • Tap map for destination'
                    : 'Demo GPS • Tap map for destination'}
              </span>
              <button
                type="button"
                className="map-badge"
                style={{ border: 'none', cursor: 'pointer' }}
                onClick={handleUseMyGps}
              >
                <Crosshair size={13} />
                GPS
              </button>
            </>
          }
        />
      </div>
    </div>
  );
};
