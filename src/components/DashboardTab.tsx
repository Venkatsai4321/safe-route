import React, { useMemo } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Bell,
  CheckCircle2,
  Map as MapIcon,
  MapPin,
  Moon,
  Navigation,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { findNearestSafeHaven, formatDistance } from '../services/mapService';
import type {
  AppTab,
  GuardianContact,
  LatLng,
  SafetyReport,
  SosAlert,
  TripSession,
  UserProfile,
} from '../types/saferoute';
import { MapView } from './MapView';

interface DashboardTabProps {
  user: UserProfile;
  userLocation: LatLng;
  isLiveGps: boolean;
  reports: SafetyReport[];
  guardians: GuardianContact[];
  trips: TripSession[];
  sosAlerts: SosAlert[];
  activeTrip: TripSession | null;
  onNavigate: (tab: AppTab) => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  user,
  userLocation,
  isLiveGps,
  reports,
  guardians,
  trips,
  sosAlerts,
  activeTrip,
  onNavigate,
}) => {
  const isNightTime = useMemo(() => {
    const h = new Date().getHours();
    return h >= 18 || h < 6;
  }, []);

  const activeAlerts = useMemo(
    () =>
      reports.filter(
        (r) => r.status === 'active' && r.category !== 'safe_haven',
      ),
    [reports],
  );

  const activeSos = sosAlerts.find((a) => a.status === 'active') ?? null;
  const nearestSafeHaven = useMemo(
    () => findNearestSafeHaven(userLocation, reports),
    [userLocation, reports],
  );

  const avgSafetyScore = useMemo(() => {
    if (activeTrip) return activeTrip.safetyScore;
    if (trips.length === 0) return 95;
    return Math.round(
      trips.reduce((sum, t) => sum + t.safetyScore, 0) / trips.length,
    );
  }, [activeTrip, trips]);

  return (
    <div className="dashboard-container">
      {/* Top Hero Welcome Banner */}
      <section className="card dashboard-hero">
        <div className="dashboard-hero-left">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="score-pill safe">
              <ShieldCheck size={13} />
              {activeSos
                ? 'SOS ACTIVE'
                : activeTrip
                  ? 'Live Trip In Progress'
                  : 'Safety Shield Ready'}
            </span>
            {isNightTime && (
              <span className="score-pill moderate">
                <Moon size={12} />
                Night Travel Mode
              </span>
            )}
            <span
              style={{
                fontSize: 11,
                color: 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <MapPin size={12} />
              {isLiveGps ? 'Live GPS' : 'Demo GPS'} ({userLocation.lat.toFixed(3)},{' '}
              {userLocation.lng.toFixed(3)})
            </span>
          </div>

          <h2 style={{ margin: '10px 0 4px', fontSize: 20, fontWeight: 800 }}>
            Welcome back, {user.displayName}
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
            {activeTrip
              ? `Heading to ${activeTrip.destinationName} • Share Code: ${activeTrip.shareCode}`
              : 'Monitor surrounding safety zones, launch safe navigation, or alert guardians in one tap.'}
          </p>
        </div>

        <div className="dashboard-hero-actions">
          <button
            type="button"
            className="btn btn-safe btn-sm"
            onClick={() => onNavigate(activeTrip ? 'track' : 'routes')}
          >
            <Navigation size={14} />
            {activeTrip ? 'Open Live Trip' : 'Plan Safe Route'}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onNavigate('sos')}
          >
            <AlertOctagon size={14} />
            {activeSos ? 'Manage SOS' : 'SOS Center'}
          </button>
        </div>
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="dashboard-kpi-grid">
        <div className="card dashboard-kpi">
          <div className="kpi-icon safe">
            <ShieldCheck size={18} />
          </div>
          <div>
            <div className="kpi-value">{avgSafetyScore}%</div>
            <div className="kpi-label">Route Safety</div>
          </div>
        </div>

        <div className="card dashboard-kpi">
          <div className="kpi-icon danger">
            <ShieldAlert size={18} />
          </div>
          <div>
            <div className="kpi-value">{activeAlerts.length}</div>
            <div className="kpi-label">Active Hazards</div>
          </div>
        </div>

        <div className="card dashboard-kpi">
          <div className="kpi-icon blue">
            <Users size={18} />
          </div>
          <div>
            <div className="kpi-value">{guardians.length}</div>
            <div className="kpi-label">Guardians</div>
          </div>
        </div>

        <div className="card dashboard-kpi">
          <div className="kpi-icon safe">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <div className="kpi-value">{trips.length}</div>
            <div className="kpi-label">Logged Trips</div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Dashboard Grid: Map + Quick Actions / Feeds */}
      <section className="dashboard-main-grid">
        {/* Left: Live Surroundings Map + Nearest Safe Haven */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <h3 className="card-title">Live Surroundings Map</h3>
              <p className="card-subtitle">
                Nearby hazards, crime alerts &amp; 24x7 safe havens
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onNavigate('routes')}
            >
              <MapIcon size={14} />
              Full Map
            </button>
          </div>

          <div className="dashboard-map-wrap">
            <MapView
              center={userLocation}
              userLocation={userLocation}
              reports={reports.filter((r) => r.status === 'active')}
              topBadge={
                <span className="map-badge">
                  {activeAlerts.length} hazard(s) nearby
                </span>
              }
            />
          </div>

          {nearestSafeHaven && (
            <div
              style={{
                background: 'var(--bg-muted)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 12,
                padding: '10px 12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Shield size={18} color="#059669" />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>
                    {nearestSafeHaven.report.title}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Nearest Safe Haven •{' '}
                    {formatDistance(nearestSafeHaven.distanceMeters)} away
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-safe btn-sm"
                onClick={() => onNavigate('routes')}
              >
                Route
              </button>
            </div>
          )}
        </div>

        {/* Right: Quick Actions + Recent Community Alerts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Quick Actions */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 className="card-title">Quick Safety Actions</h3>
            <div className="quick-actions-grid">
              <button
                type="button"
                className="quick-action-btn"
                onClick={() => onNavigate('routes')}
              >
                <Navigation size={18} color="#059669" />
                <span>Find Safe Route</span>
              </button>
              <button
                type="button"
                className="quick-action-btn"
                onClick={() => onNavigate('sos')}
              >
                <AlertOctagon size={18} color="#dc2626" />
                <span>SOS / Siren</span>
              </button>
              <button
                type="button"
                className="quick-action-btn"
                onClick={() => onNavigate('alerts')}
              >
                <Bell size={18} color="#f59e0b" />
                <span>Report Hazard</span>
              </button>
              <button
                type="button"
                className="quick-action-btn"
                onClick={() => onNavigate('track')}
              >
                <CheckCircle2 size={18} color="#2563eb" />
                <span>Track &amp; Insights</span>
              </button>
            </div>
          </div>

          {/* Latest Community Safety Alerts */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <h3 className="card-title">Latest Safety Alerts</h3>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onNavigate('alerts')}
              >
                View All
                <ArrowRight size={13} />
              </button>
            </div>

            {activeAlerts.slice(0, 3).map((alert) => (
              <div
                key={alert.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 11px',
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
                    {alert.title}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {alert.address || alert.category}
                  </div>
                </div>
                <span
                  className={`score-pill ${
                    alert.severity === 'high' ? 'high_risk' : 'moderate'
                  }`}
                >
                  {alert.severity.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
