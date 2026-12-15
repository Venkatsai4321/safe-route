import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Plus,
  Share2,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { reverseGeocode } from '../services/mapService';
import {
  buildGuardianEmailUri,
  buildGuardianSmsUri,
  buildWhatsAppUri,
  openExternalUri,
  placePhoneCall,
  sanitizePhoneNumber,
  shareSafetyMessage,
  showLocalAlertNotification,
  triggerSosHaptics,
} from '../services/platformService';
import {
  startEmergencySiren,
  stopEmergencySiren,
} from '../services/sirenService';
import type {
  GuardianContact,
  LatLng,
  SosAlert,
  TripSession,
  UserProfile,
} from '../types/saferoute';
import { MapView } from './MapView';

interface SosTabProps {
  user: UserProfile;
  userLocation: LatLng;
  guardians: GuardianContact[];
  alerts: SosAlert[];
  activeTrip: TripSession | null;
  useCountdown?: boolean;
  autoSirenOnSos?: boolean;
  medicalSummary?: string;
  sectionTitle?: string;
  onTriggerSos: (payload: {
    tripId: string | null;
    coords: LatLng;
    address: string;
    message: string;
  }) => Promise<void>;
  onResolveSos: (alertId: string, tripId: string | null) => Promise<void>;
  onAddGuardian: (input: {
    name: string;
    phone: string;
    relation: string;
    email?: string;
  }) => Promise<void>;
  onDeleteGuardian: (id: string) => Promise<void>;
}

export const SosTab: React.FC<SosTabProps> = ({
  user,
  userLocation,
  guardians,
  alerts,
  activeTrip,
  useCountdown = true,
  autoSirenOnSos = false,
  medicalSummary = '',
  sectionTitle = 'Emergency Preparedness',
  onTriggerSos,
  onResolveSos,
  onAddGuardian,
  onDeleteGuardian,
}) => {
  const [countdown, setCountdown] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showAddGuardian, setShowAddGuardian] = useState(false);

  const [gName, setGName] = useState('');
  const [gPhone, setGPhone] = useState('');
  const [gRelation, setGRelation] = useState('Family');
  const [gEmail, setGEmail] = useState('');
  const [savingGuardian, setSavingGuardian] = useState(false);
  const [guardianError, setGuardianError] = useState<string | null>(null);

  const [sirenOn, setSirenOn] = useState(false);
  const [currentAddress, setCurrentAddress] = useState<string>('Locating...');
  const [sosReason, setSosReason] = useState<string>('General Emergency');
  const [customNote, setCustomNote] = useState<string>('');
  const [quickDialNumber, setQuickDialNumber] = useState<string>('');
  const dialInputRef = useRef<HTMLInputElement | null>(null);

  const activeSos = alerts.find((a) => a.status === 'active') ?? null;

  useEffect(() => {
    let cancelled = false;
    void reverseGeocode(userLocation).then((addr) => {
      if (!cancelled) setCurrentAddress(addr);
    });
    return () => {
      cancelled = true;
    };
  }, [userLocation.lat, userLocation.lng]);

  useEffect(() => {
    return () => {
      stopEmergencySiren();
    };
  }, []);

  const handleRealCall = (phone: string, label?: string) => {
    const ok = placePhoneCall(phone);
    if (!ok) {
      setFeedback('Enter a valid mobile number (at least 3 digits) to place a call.');
      dialInputRef.current?.focus();
      return;
    }
    setFeedback(`Calling ${label ? `${label} (${phone})` : phone}...`);
  };

  const handleQuickDialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleRealCall(quickDialNumber);
  };

  const toggleSiren = () => {
    if (sirenOn) {
      stopEmergencySiren();
      setSirenOn(false);
    } else {
      const started = startEmergencySiren();
      setSirenOn(started);
      if (started) {
        void triggerSosHaptics();
      }
    }
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      void executeSos();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const executeSos = async () => {
    setSending(true);
    try {
      await triggerSosHaptics();
      if (autoSirenOnSos) {
        const started = startEmergencySiren();
        if (started) setSirenOn(true);
      }
      const address = await reverseGeocode(userLocation);
      setCurrentAddress(address);
      const baseMsg = customNote.trim()
        ? `[${sosReason}] ${customNote.trim()}`
        : `[${sosReason}] Emergency SOS triggered by ${user.displayName}. Immediate assistance requested.`;
      const finalMessage = medicalSummary
        ? `${baseMsg} (${medicalSummary})`
        : baseMsg;
      await onTriggerSos({
        tripId: activeTrip?.id ?? null,
        coords: userLocation,
        address,
        message: finalMessage,
      });

      const phoneTargets = getAlertPhoneTargets();
      const emailTargets = getAlertEmailTargets();
      void showLocalAlertNotification(
        'SafeRoute SOS Alert Activated',
        `Alert prepared for ${phoneTargets.length} phone number(s) and ${emailTargets.length} email(s). Location: ${address}`,
      );

      setFeedback(
        `SOS Alert saved! Ready to notify ${phoneTargets.length} phone number(s) and ${emailTargets.length} email(s).`,
      );
    } finally {
      setSending(false);
    }
  };

  const getAlertPhoneTargets = (): string[] => {
    const phones = guardians.map((g) => g.phone);
    if (sanitizePhoneNumber(quickDialNumber).length >= 3) {
      phones.unshift(quickDialNumber);
    }
    return Array.from(
      new Set(phones.map(sanitizePhoneNumber).filter((p) => p.length >= 3)),
    );
  };

  const getAlertEmailTargets = (): string[] => {
    return Array.from(
      new Set(
        guardians
          .map((g) => g.email?.trim() || '')
          .filter((e) => e.includes('@')),
      ),
    );
  };

  const buildAlertMessageText = (): string => {
    const lat = activeSos ? activeSos.latitude : userLocation.lat;
    const lng = activeSos ? activeSos.longitude : userLocation.lng;
    const addr = activeSos?.address || currentAddress;
    const googleLink = `https://maps.google.com/?q=${lat},${lng}`;
    const osmLink = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
    return `URGENT SOS from ${user.displayName} (${sosReason})!${
      customNote.trim() ? ` Note: ${customNote.trim()}.` : ''
    }${medicalSummary ? ` [${medicalSummary}]` : ''} Location: ${addr} (${lat.toFixed(5)}, ${lng.toFixed(5)}). Map: ${googleLink} | ${osmLink}`;
  };

  const buildSmsHref = (): string => {
    return buildGuardianSmsUri(getAlertPhoneTargets(), buildAlertMessageText());
  };

  const buildEmailHref = (): string => {
    return buildGuardianEmailUri(
      getAlertEmailTargets(),
      `URGENT SOS ALERT: ${user.displayName} needs help`,
      buildAlertMessageText(),
    );
  };

  const handleCopyCoords = async () => {
    const text = `${userLocation.lat.toFixed(5)}, ${userLocation.lng.toFixed(5)} (${currentAddress})`;
    const res = await shareSafetyMessage('My GPS Coordinates', text);
    setFeedback(
      res === 'copied'
        ? 'GPS coordinates copied to clipboard.'
        : 'Coordinates shared.',
    );
  };

  const handleSosTap = () => {
    if (activeSos || sending) return;
    if (countdown !== null) {
      setCountdown(null);
      return;
    }
    void triggerSosHaptics();
    if (useCountdown) {
      setCountdown(3);
    } else {
      void executeSos();
    }
  };

  const handleShareSos = async () => {
    const mapsLink = `https://www.openstreetmap.org/?mlat=${userLocation.lat}&mlon=${userLocation.lng}#map=16/${userLocation.lat}/${userLocation.lng}`;
    const result = await shareSafetyMessage(
      'SafeRoute Emergency SOS',
      `URGENT SOS from ${user.displayName}! Current GPS: ${userLocation.lat.toFixed(5)}, ${userLocation.lng.toFixed(5)}`,
      mapsLink,
    );
    setFeedback(
      result === 'copied'
        ? 'Emergency location link copied to clipboard!'
        : 'Shared emergency location.',
    );
  };

  const handleAddGuardianSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim() || !gPhone.trim()) return;
    setGuardianError(null);
    setSavingGuardian(true);
    try {
      await onAddGuardian({
        name: gName,
        phone: gPhone,
        relation: gRelation,
        email: gEmail,
      });
      setFeedback(`Saved ${gName.trim()} to Trusted Guardians.`);
      setGName('');
      setGPhone('');
      setGRelation('Family');
      setGEmail('');
      setShowAddGuardian(false);
    } catch (err) {
      setGuardianError(
        err instanceof Error ? err.message : 'Could not save guardian.',
      );
    } finally {
      setSavingGuardian(false);
    }
  };

  return (
    <div className="tab-two-col">
      {/* SOS Stage (Matches Poster Screen 2) */}
      <div className="card sos-stage">
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            fontWeight: 800,
            color: activeSos ? '#dc2626' : 'var(--text-primary)',
            textTransform: 'uppercase',
            letterSpacing: 0.8,
          }}
        >
          <AlertTriangle size={14} color="#dc2626" />
          {activeSos ? 'Emergency SOS Active' : sectionTitle}
        </div>

        <div className="sos-ring">
          <div className="sos-pulse" />
          <div className="sos-pulse delay" />
          <button
            type="button"
            className="sos-button"
            onClick={handleSosTap}
            disabled={sending || Boolean(activeSos)}
          >
            {countdown !== null ? (
              <>
                <span>{countdown}</span>
                <span className="sos-sub">TAP TO CANCEL</span>
              </>
            ) : (
              <>
                <span>SOS</span>
                <span className="sos-sub">
                  {activeSos ? 'ACTIVE' : 'TAP FOR HELP'}
                </span>
              </>
            )}
          </button>
        </div>

        <p
          style={{
            margin: 0,
            fontSize: 12,
            color: 'var(--text-secondary)',
            maxWidth: 320,
            lineHeight: 1.45,
          }}
        >
          {activeSos
            ? `Broadcasting live coordinates (${activeSos.latitude.toFixed(4)}, ${activeSos.longitude.toFixed(4)}) to guardians.`
            : useCountdown
              ? 'Tap SOS to alert trusted guardians with your live GPS location after a 3-second safety countdown.'
              : 'Tap SOS to immediately alert trusted guardians with your live GPS location.'}
        </p>

        {/* Live Address & Copy Strip */}
        <div
          style={{
            width: '100%',
            marginTop: 12,
            padding: '9px 11px',
            borderRadius: 12,
            background: 'var(--bg-muted)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            textAlign: 'left',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <MapPin size={12} color="#dc2626" />
              Current Location
            </div>
            <div
              style={{
                fontSize: 11,
                color: 'var(--text-muted)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {currentAddress} ({userLocation.lat.toFixed(4)},{' '}
              {userLocation.lng.toFixed(4)})
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleCopyCoords}
            title="Copy GPS Coordinates"
          >
            <Copy size={13} />
          </button>
        </div>

        {/* Situation Presets + Optional Emergency Note */}
        {!activeSos && (
          <div style={{ width: '100%', marginTop: 10, textAlign: 'left' }}>
            <div
              className="chip-row"
              style={{ marginBottom: 8, flexWrap: 'wrap', justifyContent: 'center' }}
            >
              {[
                'General Emergency',
                'Unsafe / Followed',
                'Medical Help',
                'Vehicle Breakdown',
              ].map((reason) => (
                <button
                  key={reason}
                  type="button"
                  className={`chip ${sosReason === reason ? 'active' : ''}`}
                  onClick={() => setSosReason(reason)}
                >
                  {reason}
                </button>
              ))}
            </div>
            <input
              className="input-field"
              style={{ fontSize: 12, padding: '8px 10px' }}
              placeholder="Optional note for guardians (e.g., cab number, landmark)..."
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              maxLength={240}
            />
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            width: '100%',
            marginTop: 12,
          }}
        >
          <a
            href={buildSmsHref()}
            className="btn btn-outline btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <MessageSquare size={14} color="#059669" />
            SMS Guardians
          </a>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleShareSos}
          >
            <Share2 size={14} />
            Share GPS
          </button>
          <button
            type="button"
            className={`btn btn-sm ${sirenOn ? 'btn-danger' : 'btn-outline'}`}
            onClick={toggleSiren}
          >
            {sirenOn ? <VolumeX size={14} /> : <Volume2 size={14} color="#dc2626" />}
            {sirenOn ? 'Stop Siren' : 'Loud Siren'}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              const target =
                quickDialNumber.trim() || guardians[0]?.phone || '';
              if (target) {
                handleRealCall(target, guardians[0]?.name);
              } else {
                dialInputRef.current?.focus();
                setFeedback('Add a guardian or enter a mobile number below to call.');
              }
            }}
          >
            <PhoneCall size={14} color="#2563eb" />
            {guardians[0] ? `Call ${guardians[0].name.split(' ')[0]}` : 'Quick Call'}
          </button>
        </div>

        {/* Direct Mobile Number Dialer */}
        <form
          onSubmit={handleQuickDialSubmit}
          style={{
            display: 'flex',
            gap: 8,
            width: '100%',
            marginTop: 10,
          }}
        >
          <input
            ref={dialInputRef}
            type="tel"
            className="input-field"
            style={{ fontSize: 13, padding: '8px 11px' }}
            placeholder="Enter mobile number to call (e.g. +91 9876543210)"
            value={quickDialNumber}
            onChange={(e) => setQuickDialNumber(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-safe btn-sm"
            style={{ whiteSpace: 'nowrap' }}
          >
            <PhoneCall size={14} />
            Call Now
          </button>
        </form>

        {/* Emergency Helpline Quick-Dial Bar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 6,
            width: '100%',
            marginTop: 10,
          }}
        >
          {[
            { num: '112', label: 'SOS' },
            { num: '100', label: 'Police' },
            { num: '108', label: 'Ambulance' },
            { num: '1091', label: 'Women' },
          ].map((h) => (
            <a
              key={h.num}
              href={`tel:${h.num}`}
              style={{
                textDecoration: 'none',
                background: 'var(--bg-muted)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 10,
                padding: '7px 4px',
                color: 'var(--text-primary)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
              }}
            >
              <strong style={{ fontSize: 12 }}>{h.num}</strong>
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {h.label}
              </span>
            </a>
          ))}
        </div>

        {activeSos && (
          <div
            style={{
              width: '100%',
              marginTop: 12,
              padding: 12,
              borderRadius: 12,
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              textAlign: 'left',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 800, color: '#dc2626' }}>
              Alert Guardians via Phone &amp; Email
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              Phones ({getAlertPhoneTargets().length}):{' '}
              {getAlertPhoneTargets().join(', ') || 'None added'}
              <br />
              Emails ({getAlertEmailTargets().length}):{' '}
              {getAlertEmailTargets().join(', ') || 'None added'}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => openExternalUri(buildSmsHref())}
              >
                <MessageSquare size={14} />
                Send SMS Alert
              </button>
              <button
                type="button"
                className="btn btn-blue btn-sm"
                onClick={() => openExternalUri(buildEmailHref())}
              >
                <Mail size={14} />
                Send Email Alert
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: '#16a34a', color: '#ffffff' }}
                onClick={() =>
                  openExternalUri(
                    buildWhatsAppUri(
                      guardians[0]?.phone || quickDialNumber,
                      buildAlertMessageText(),
                    ),
                  )
                }
              >
                <MessageCircle size={14} />
                WhatsApp Alert
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  const num = guardians[0]?.phone || quickDialNumber;
                  if (num) placePhoneCall(num);
                }}
              >
                <PhoneCall size={14} color="#059669" />
                Call Parent
              </button>
            </div>
            <button
              type="button"
              className="btn btn-safe"
              style={{ width: '100%', marginTop: 2 }}
              onClick={() => onResolveSos(activeSos.id, activeSos.tripId)}
            >
              <CheckCircle2 size={17} />
              I Am Safe — Resolve SOS
            </button>
          </div>
        )}

        {feedback && (
          <div
            style={{
              marginTop: 10,
              fontSize: 12,
              color: '#065f46',
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              borderRadius: 10,
              padding: '8px 10px',
              width: '100%',
            }}
          >
            {feedback}
          </div>
        )}
      </div>

      {/* Right Column: Live Pin Map + Trusted Guardians + SOS History */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <h2 className="card-title">Live SOS Beacon Map</h2>
            <p className="card-subtitle">
              Exact coordinates shared when SOS is triggered
            </p>
          </div>
          <div className="sos-map-wrap">
            <MapView
              center={userLocation}
              userLocation={userLocation}
              topBadge={
                <span className="map-badge">
                  {activeSos ? 'SOS Beacon Active' : 'GPS Ready'}
                </span>
              }
            />
          </div>
        </div>

        {/* Trusted Guardians */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <h2 className="card-title">Trusted Guardians</h2>
            <p className="card-subtitle">
              Notified during SOS & live trip sharing
            </p>
          </div>
          <button
            type="button"
            className="btn btn-blue btn-sm"
            onClick={() => setShowAddGuardian((v) => !v)}
          >
            <UserPlus size={14} />
            Add
          </button>
        </div>

        {showAddGuardian && (
          <form
            onSubmit={handleAddGuardianSubmit}
            style={{
              background: 'var(--bg-muted)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <input
              className="input-field"
              placeholder="Guardian Name"
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              required
            />
            <input
              className="input-field"
              placeholder="Phone (+91 98400 11223)"
              value={gPhone}
              onChange={(e) => setGPhone(e.target.value)}
              required
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                className="input-field"
                placeholder="Relation (Mother, Friend)"
                value={gRelation}
                onChange={(e) => setGRelation(e.target.value)}
                required
              />
              <input
                type="email"
                className="input-field"
                placeholder="Email (optional)"
                value={gEmail}
                onChange={(e) => setGEmail(e.target.value)}
              />
            </div>
            {guardianError && (
              <div
                style={{
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  padding: '8px 10px',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              >
                {guardianError}
              </div>
            )}
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={savingGuardian}
            >
              <Plus size={14} />
              {savingGuardian ? 'Saving...' : 'Save Guardian'}
            </button>
          </form>
        )}

        {guardians.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
            No guardians added yet. Add a family member or trusted contact.
          </p>
        ) : (
          guardians.map((g) => (
            <div
              key={g.id}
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
              <div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{g.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {g.relation} • {g.phone}
                  {g.email ? ` • ${g.email}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <a
                  href={`tel:${sanitizePhoneNumber(g.phone)}`}
                  onClick={() => setFeedback(`Calling ${g.name} (${g.phone})...`)}
                  className="btn btn-safe btn-sm"
                  style={{ textDecoration: 'none', padding: '6px 9px' }}
                  title={`Call ${g.name}`}
                >
                  <PhoneCall size={13} />
                </a>
                <a
                  href={buildGuardianSmsUri([g.phone], buildAlertMessageText())}
                  className="btn btn-outline btn-sm"
                  style={{ textDecoration: 'none', padding: '6px 9px' }}
                  title={`SMS ${g.name}`}
                >
                  <MessageSquare size={13} color="#2563eb" />
                </a>
                <a
                  href={buildWhatsAppUri(g.phone, buildAlertMessageText())}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                  style={{ textDecoration: 'none', padding: '6px 9px' }}
                  title={`WhatsApp ${g.name}`}
                >
                  <MessageCircle size={13} color="#16a34a" />
                </a>
                {g.email && (
                  <a
                    href={buildGuardianEmailUri(
                      [g.email],
                      `SafeRoute SOS Alert from ${user.displayName}`,
                      buildAlertMessageText(),
                    )}
                    className="btn btn-outline btn-sm"
                    style={{ textDecoration: 'none', padding: '6px 9px' }}
                    title={`Email ${g.name}`}
                  >
                    <Mail size={13} color="#dc2626" />
                  </a>
                )}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ padding: '6px 9px' }}
                  onClick={() => onDeleteGuardian(g.id)}
                >
                  <Trash2 size={13} color="#dc2626" />
                </button>
              </div>
            </div>
          ))
        )}
        </div>

        {/* Recent SOS History */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="card-title">SOS Alert Log</h2>
          {alerts.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
              No SOS alerts triggered. Your emergency history appears here.
            </p>
          ) : (
            alerts.slice(0, 5).map((item) => (
              <div
                key={item.id}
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
                      fontSize: 12.5,
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.message}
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
                    {new Date(item.createdAtMs).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    • {item.address || `${item.latitude.toFixed(3)}, ${item.longitude.toFixed(3)}`}
                  </div>
                </div>
                <span
                  className={`score-pill ${
                    item.status === 'active' ? 'high_risk' : 'safe'
                  }`}
                >
                  {item.status.toUpperCase()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
