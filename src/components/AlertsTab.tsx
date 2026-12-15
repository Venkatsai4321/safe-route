import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Plus,
  ThumbsUp,
  X,
} from 'lucide-react';
import { reverseGeocode } from '../services/mapService';
import type {
  LatLng,
  ReportCategory,
  ReportSeverity,
  SafetyReport,
  UserProfile,
} from '../types/saferoute';
import { MapView } from './MapView';

interface AlertsTabProps {
  user: UserProfile;
  userLocation: LatLng;
  reports: SafetyReport[];
  sectionTitle?: string;
  onCreateReport: (input: {
    category: ReportCategory;
    severity: ReportSeverity;
    title: string;
    description: string;
    latitude: number;
    longitude: number;
    address: string;
  }) => Promise<void>;
  onConfirmReport: (report: SafetyReport) => Promise<void>;
  onResolveReport: (reportId: string) => Promise<void>;
  onSeedCommunityAlerts?: () => Promise<number>;
}

const CATEGORY_LABELS: Record<ReportCategory | 'all', string> = {
  all: 'All',
  crime: 'Crime',
  accident: 'Accident',
  lighting: 'Dark Area',
  hazard: 'Road Hazard',
  harassment: 'Harassment',
  safe_haven: 'Safe Haven',
};

export const AlertsTab: React.FC<AlertsTabProps> = ({
  user,
  userLocation,
  reports,
  sectionTitle = 'COMMUNITY ALERTS',
  onCreateReport,
  onConfirmReport,
  onResolveReport,
  onSeedCommunityAlerts,
}) => {
  const [filter, setFilter] = useState<ReportCategory | 'all'>('all');
  const [showModal, setShowModal] = useState(false);

  const [category, setCategory] = useState<ReportCategory>('hazard');
  const [severity, setSeverity] = useState<ReportSeverity>('medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pinCoords, setPinCoords] = useState<LatLng>(userLocation);
  const [address, setAddress] = useState('Near current GPS location');
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const filteredReports = useMemo(() => {
    const activeFirst = [...reports].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
      return b.createdAtMs - a.createdAtMs;
    });
    if (filter === 'all') return activeFirst;
    return activeFirst.filter((r) => r.category === filter);
  }, [reports, filter]);

  const handleMapClickForReport = async (coords: LatLng) => {
    setPinCoords(coords);
    const addr = await reverseGeocode(coords);
    setAddress(addr);
    setShowModal(true);
  };

  const handleOpenNewReport = async () => {
    setPinCoords(userLocation);
    setShowModal(true);
    const addr = await reverseGeocode(userLocation);
    setAddress(addr);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onCreateReport({
        category,
        severity,
        title,
        description,
        latitude: pinCoords.lat,
        longitude: pinCoords.lng,
        address,
      });
      setTitle('');
      setDescription('');
      setShowModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="tab-split">
      <div className="split-panel-col">
        {/* Header Banner (Matches Poster Screen 3 "ALERT") */}
        <div
          className="card"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 14px',
          }}
        >
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertCircle size={17} color="#dc2626" />
              {sectionTitle}
            </h2>
            <p className="card-subtitle">
              Tap anywhere on map to pin a new safety alert
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            {onSeedCommunityAlerts && reports.length < 7 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await onSeedCommunityAlerts();
                  } finally {
                    setSeeding(false);
                  }
                }}
              >
                {seeding ? 'Loading...' : '+ Sample Alerts'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={handleOpenNewReport}
            >
              <Plus size={15} />
              Report
            </button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="chip-row">
          {(Object.keys(CATEGORY_LABELS) as Array<ReportCategory | 'all'>).map(
            (key) => (
              <button
                key={key}
                type="button"
                className={`chip ${filter === key ? 'active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {CATEGORY_LABELS[key]}
              </button>
            ),
          )}
        </div>

      {/* Community Feed */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {filteredReports.map((report) => {
          const alreadyConfirmed = report.confirmedBy.includes(user.uid);
          const isMine = report.reporterId === user.uid;
          const badgeClass =
            report.category === 'safe_haven'
              ? 'safe'
              : report.severity === 'high'
                ? 'high_risk'
                : report.severity === 'medium'
                  ? 'moderate'
                  : 'safe';

          return (
            <div
              key={report.id}
              className="card"
              style={{
                opacity: report.status === 'resolved' ? 0.65 : 1,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 8,
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>
                    {report.title}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      marginTop: 2,
                    }}
                  >
                    <MapPin size={12} />
                    {report.address || `${report.latitude.toFixed(4)}, ${report.longitude.toFixed(4)}`}
                  </div>
                </div>
                <span className={`score-pill ${badgeClass}`}>
                  {report.category === 'safe_haven'
                    ? 'Safe Haven'
                    : report.severity.toUpperCase()}
                </span>
              </div>

              {report.description && (
                <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {report.description}
                </p>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: 6,
                  borderTop: '1px solid var(--border-subtle)',
                  fontSize: 11,
                  color: 'var(--text-muted)',
                }}
              >
                <span>
                  By {report.reporterName} •{' '}
                  {report.status === 'resolved' ? 'Resolved' : 'Active'}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {report.status === 'active' && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={alreadyConfirmed}
                      onClick={() => onConfirmReport(report)}
                    >
                      <ThumbsUp size={12} />
                      {report.confirmations}
                    </button>
                  )}
                  {isMine && report.status === 'active' && (
                    <button
                      type="button"
                      className="btn btn-safe btn-sm"
                      onClick={() => onResolveReport(report.id)}
                    >
                      <CheckCircle2 size={12} />
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        </div>
      </div>

      {/* Live Alerts Map (Right on Desktop / Top on Mobile) */}
      <div className="split-map-col">
        <MapView
          center={userLocation}
          userLocation={userLocation}
          reports={filteredReports.filter((r) => r.status === 'active')}
          onMapClick={handleMapClickForReport}
          topBadge={
            <span className="map-badge">
              {filteredReports.filter((r) => r.status === 'active').length} active
              zones shown
            </span>
          }
        />
      </div>

      {/* Report Modal Sheet */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                Report Safety Update
              </h3>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowModal(false)}
              >
                <X size={15} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="input-group">
                  <label className="input-label">Category</label>
                  <select
                    className="select-field"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ReportCategory)}
                  >
                    <option value="crime">Crime / Snatching</option>
                    <option value="accident">Accident Zone</option>
                    <option value="lighting">Poor Lighting</option>
                    <option value="hazard">Road Hazard</option>
                    <option value="harassment">Harassment</option>
                    <option value="safe_haven">Safe Haven (Police/CCTV)</option>
                  </select>
                </div>

                <div className="input-group">
                  <label className="input-label">Severity</label>
                  <select
                    className="select-field"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as ReportSeverity)}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">Alert Title</label>
                <input
                  className="input-field"
                  placeholder="e.g., Dark alley near bus stop"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={120}
                />
              </div>

              <div className="input-group">
                <label className="input-label">Location</label>
                <input
                  className="input-field"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={200}
                />
              </div>

              <div className="input-group">
                <label className="input-label">Details (Optional)</label>
                <textarea
                  className="textarea-field"
                  rows={3}
                  placeholder="Share context so travelers can avoid or stay alert..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={1000}
                />
              </div>

              <button
                type="submit"
                className="btn btn-danger"
                disabled={submitting}
              >
                {submitting ? 'Publishing...' : 'Publish Safety Report'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
