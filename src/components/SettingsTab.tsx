import React, { useState } from 'react';
import {
  BellRing,
  Globe,
  HeartPulse,
  LogOut,
  Mail,
  MessageCircle,
  MessageSquare,
  Monitor,
  Moon,
  Navigation,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { getTranslations, LANGUAGE_OPTIONS } from '../i18n/translations';
import { isFirebaseConfigured } from '../services/firebase';
import {
  buildGuardianEmailUri,
  buildGuardianSmsUri,
  buildWhatsAppUri,
  getPlatformLabel,
  sanitizePhoneNumber,
  showLocalAlertNotification,
} from '../services/platformService';
import type {
  AppPreferences,
  GuardianContact,
  LanguageCode,
  ThemeMode,
  UserProfile,
} from '../types/saferoute';

interface SettingsTabProps {
  user: UserProfile;
  preferences: AppPreferences;
  guardians: GuardianContact[];
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onAddGuardian: (input: {
    name: string;
    phone: string;
    relation: string;
    email?: string;
  }) => Promise<void>;
  onDeleteGuardian: (id: string) => Promise<void>;
  onSignOut: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  user,
  preferences,
  guardians,
  onUpdatePreferences,
  onAddGuardian,
  onDeleteGuardian,
  onSignOut,
}) => {
  const t = getTranslations(preferences.language);
  const isLiveBackend = isFirebaseConfigured && !user.isDemo;

  const [pName, setPName] = useState('');
  const [pRelation, setPRelation] = useState('Mother');
  const [pPhone, setPPhone] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [savingParent, setSavingParent] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);

  const themes: Array<{
    mode: ThemeMode;
    label: string;
    icon: React.ReactNode;
  }> = [
    { mode: 'light', label: t.themeLight, icon: <Sun size={16} /> },
    { mode: 'dark', label: t.themeDark, icon: <Moon size={16} /> },
    { mode: 'system', label: t.themeSystem, icon: <Monitor size={16} /> },
  ];

  const handleSaveParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pPhone.trim()) return;
    setSavingParent(true);
    setStatusIsError(false);
    setStatusNotice(null);
    try {
      await onAddGuardian({
        name: pName,
        phone: pPhone,
        relation: pRelation,
        email: pEmail,
      });
      setStatusNotice(
        `${pName.trim()} (${pRelation}) saved! They will receive SOS alerts via phone & email.`,
      );
      setPName('');
      setPPhone('');
      setPEmail('');
      setPRelation('Mother');
    } catch (err) {
      setStatusIsError(true);
      setStatusNotice(
        err instanceof Error ? err.message : 'Could not save parent contact.',
      );
    } finally {
      setSavingParent(false);
    }
  };

  const handleTestNotification = async () => {
    const shown = await showLocalAlertNotification(
      'SafeRoute Test Alert',
      `Alerts are active for ${guardians.length} parent/guardian contact(s).`,
    );
    setStatusIsError(false);
    setStatusNotice(
      shown
        ? 'Test alert notification delivered!'
        : 'Browser notifications blocked or unsupported on this browser — SMS, Email, and Siren remain ready.',
    );
  };

  return (
    <div className="settings-grid">
      {/* Header Banner */}
      <div className="card settings-banner">
        <div>
          <h2 className="card-title" style={{ fontSize: 18 }}>
            {t.settingsTitle}
          </h2>
          <p className="card-subtitle">{t.settingsSubtitle}</p>
        </div>
        <span className={`status-pill ${isLiveBackend ? 'live' : 'demo'}`}>
          {isLiveBackend ? 'Firebase Live' : 'Demo Mode'}
        </span>
      </div>

      {/* Parents & Emergency Contacts (Full-Width on Desktop) */}
      <div
        className="card settings-banner"
        style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={18} color="#2563eb" />
            <div>
              <h3 className="card-title">
                Parents &amp; Emergency Alert Contacts ({guardians.length})
              </h3>
              <p className="card-subtitle">
                Add parent phone numbers &amp; emails to automatically receive SOS
                alerts and trip tracking
              </p>
            </div>
          </div>
          <span className="score-pill safe">Synced with SOS</span>
        </div>

        <form
          onSubmit={handleSaveParent}
          style={{
            background: 'var(--bg-muted)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 14,
            padding: 12,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: 8,
            alignItems: 'end',
          }}
        >
          <div className="input-group">
            <label className="input-label">Parent / Guardian Name</label>
            <input
              className="input-field"
              placeholder="e.g., Lakshmi Devi"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Relation</label>
            <select
              className="select-field"
              value={pRelation}
              onChange={(e) => setPRelation(e.target.value)}
            >
              <option value="Mother">Mother</option>
              <option value="Father">Father</option>
              <option value="Parent">Parent</option>
              <option value="Guardian">Guardian</option>
              <option value="Spouse">Spouse</option>
              <option value="Sibling">Sibling</option>
              <option value="Friend">Friend</option>
            </select>
          </div>

          <div className="input-group">
            <label className="input-label">Mobile Number (for Call &amp; SMS)</label>
            <input
              type="tel"
              className="input-field"
              placeholder="+91 98400 11223"
              value={pPhone}
              onChange={(e) => setPPhone(e.target.value)}
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Email Address (for SOS Email)</label>
            <input
              type="email"
              className="input-field"
              placeholder="parent@gmail.com"
              value={pEmail}
              onChange={(e) => setPEmail(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={savingParent}
            style={{ height: 41 }}
          >
            <UserPlus size={15} />
            {savingParent ? 'Saving...' : 'Add Parent / Contact'}
          </button>
        </form>

        {statusNotice && (
          <div
            style={{
              fontSize: 12,
              color: statusIsError ? '#991b1b' : '#065f46',
              background: statusIsError ? '#fef2f2' : '#ecfdf5',
              border: `1px solid ${statusIsError ? '#fecaca' : '#a7f3d0'}`,
              borderRadius: 10,
              padding: '8px 10px',
            }}
          >
            {statusNotice}
          </div>
        )}

        {guardians.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
            No parent or guardian contacts added yet. Add at least one parent
            above so SOS alerts can notify them.
          </p>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 8,
            }}
          >
            {guardians.map((g) => (
              <div
                key={g.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--bg-muted)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{g.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {g.relation} • {g.phone}
                  </div>
                  {g.email && (
                    <div
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {g.email}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                  <a
                    href={`tel:${sanitizePhoneNumber(g.phone)}`}
                    className="btn btn-safe btn-sm"
                    style={{ textDecoration: 'none', padding: '6px 8px' }}
                    title={`Call ${g.name}`}
                  >
                    <PhoneCall size={13} />
                  </a>
                  <a
                    href={buildGuardianSmsUri(
                      [g.phone],
                      `SafeRoute SOS Check from ${user.displayName}`,
                    )}
                    className="btn btn-outline btn-sm"
                    style={{ textDecoration: 'none', padding: '6px 8px' }}
                    title={`SMS ${g.name}`}
                  >
                    <MessageSquare size={13} color="#2563eb" />
                  </a>
                  <a
                    href={buildWhatsAppUri(
                      g.phone,
                      `SafeRoute Live Safety Check from ${user.displayName}`,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm"
                    style={{ textDecoration: 'none', padding: '6px 8px' }}
                    title={`WhatsApp ${g.name}`}
                  >
                    <MessageCircle size={13} color="#16a34a" />
                  </a>
                  {g.email && (
                    <a
                      href={buildGuardianEmailUri(
                        [g.email],
                        `SafeRoute Emergency Contact Test — ${user.displayName}`,
                        `You are listed as an emergency contact for ${user.displayName} on SafeRoute.`,
                      )}
                      className="btn btn-outline btn-sm"
                      style={{ textDecoration: 'none', padding: '6px 8px' }}
                      title={`Email ${g.name}`}
                    >
                      <Mail size={13} color="#dc2626" />
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ padding: '6px 8px' }}
                    onClick={() => onDeleteGuardian(g.id)}
                    title={`Remove ${g.name}`}
                  >
                    <Trash2 size={13} color="#dc2626" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Emergency Medical & Home Profile */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <HeartPulse size={18} color="#dc2626" />
          <div>
            <h3 className="card-title">Emergency Medical &amp; Home Info</h3>
            <p className="card-subtitle">
              Shared in SOS alerts to help responders and parents
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 8 }}>
          <div className="input-group">
            <label className="input-label">Blood Group</label>
            <select
              className="select-field"
              value={preferences.bloodGroup}
              onChange={(e) =>
                onUpdatePreferences({ bloodGroup: e.target.value })
              }
            >
              <option value="">Not Set</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
            </select>
          </div>

          <div className="input-group">
            <label className="input-label">Home / Hostel Landmark</label>
            <input
              className="input-field"
              placeholder="e.g., SIMATS Hostel / Anna Nagar"
              value={preferences.homeAddress}
              onChange={(e) =>
                onUpdatePreferences({ homeAddress: e.target.value })
              }
              maxLength={120}
            />
          </div>
        </div>

        <label className="toggle-row">
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              Attach Medical &amp; Home Info to SOS
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Automatically includes blood group and home landmark in SOS messages
            </div>
          </div>
          <input
            type="checkbox"
            className="toggle-input"
            checked={preferences.attachMedicalToSos}
            onChange={(e) =>
              onUpdatePreferences({ attachMedicalToSos: e.target.checked })
            }
          />
        </label>
      </div>

      {/* Safety, Alerts & GPS Controls */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldAlert size={18} color="#dc2626" />
            <div>
              <h3 className="card-title">{t.safetyPrefsTitle}</h3>
              <p className="card-subtitle">{t.safetyPrefsSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleTestNotification}
          >
            <BellRing size={13} />
            Test Alert
          </button>
        </div>

        <label className="toggle-row">
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              {t.sosCountdownLabel}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {t.sosCountdownDesc}
            </div>
          </div>
          <input
            type="checkbox"
            className="toggle-input"
            checked={preferences.sosCountdown}
            onChange={(e) =>
              onUpdatePreferences({ sosCountdown: e.target.checked })
            }
          />
        </label>

        <label className="toggle-row">
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              Auto-Start Deterrent Siren on SOS
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Plays loud emergency siren automatically when SOS fires
            </div>
          </div>
          <input
            type="checkbox"
            className="toggle-input"
            checked={preferences.autoSirenOnSos}
            onChange={(e) =>
              onUpdatePreferences({ autoSirenOnSos: e.target.checked })
            }
          />
        </label>

        <label className="toggle-row">
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              {t.highAccuracyLabel}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {t.highAccuracyDesc}
            </div>
          </div>
          <input
            type="checkbox"
            className="toggle-input"
            checked={preferences.highAccuracyGps}
            onChange={(e) =>
              onUpdatePreferences({ highAccuracyGps: e.target.checked })
            }
          />
        </label>

        <label className="toggle-row">
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              Auto-Alert If Stopped Travelling
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Automatically alerts parents (Email, SMS, WhatsApp &amp; Call) if
              no movement is detected
            </div>
          </div>
          <input
            type="checkbox"
            className="toggle-input"
            checked={preferences.autoAlertOnStop}
            onChange={(e) =>
              onUpdatePreferences({ autoAlertOnStop: e.target.checked })
            }
          />
        </label>

        <div className="toggle-row" style={{ cursor: 'default' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              Stationary Stop Timeout
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Trigger auto-SOS if stopped longer than this duration
            </div>
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            {([10, 15, 20, 30] as const).map((mins) => (
              <button
                key={mins}
                type="button"
                className={`chip ${
                  preferences.stationaryMinutes === mins ? 'active' : ''
                }`}
                onClick={() =>
                  onUpdatePreferences({ stationaryMinutes: mins })
                }
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>

        <div className="toggle-row" style={{ cursor: 'default' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              Default Safe Check-In Timer
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Reminder frequency during active live trips
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {([15, 30] as const).map((mins) => (
              <button
                key={mins}
                type="button"
                className={`chip ${
                  preferences.defaultCheckInMinutes === mins ? 'active' : ''
                }`}
                onClick={() =>
                  onUpdatePreferences({ defaultCheckInMinutes: mins })
                }
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Theme & Appearance */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sun size={18} color="#2563eb" />
          <div>
            <h3 className="card-title">{t.appearanceTitle}</h3>
            <p className="card-subtitle">{t.appearanceSubtitle}</p>
          </div>
        </div>

        <div className="theme-grid">
          {themes.map((item) => {
            const active = preferences.theme === item.mode;
            return (
              <button
                key={item.mode}
                type="button"
                className={`choice-tile ${active ? 'active' : ''}`}
                onClick={() => onUpdatePreferences({ theme: item.mode })}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Language Preference */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Globe size={18} color="#059669" />
          <div>
            <h3 className="card-title">{t.languageTitle}</h3>
            <p className="card-subtitle">{t.languageSubtitle}</p>
          </div>
        </div>

        <div className="lang-grid">
          {LANGUAGE_OPTIONS.map((lang) => {
            const active = preferences.language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                className={`choice-tile ${active ? 'active' : ''}`}
                onClick={() =>
                  onUpdatePreferences({ language: lang.code as LanguageCode })
                }
              >
                <strong style={{ fontSize: 14 }}>{lang.nativeLabel}</strong>
                <span style={{ fontSize: 11, opacity: 0.8 }}>{lang.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Account & Platform Card */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <User size={18} color="#2563eb" />
          <div>
            <h3 className="card-title">{t.accountTitle}</h3>
            <p className="card-subtitle">{getPlatformLabel()}</p>
          </div>
        </div>

        <div className="info-box">
          <div className="info-row">
            <span>User</span>
            <strong>{user.displayName}</strong>
          </div>
          <div className="info-row">
            <span>Email</span>
            <strong>{user.email || 'Not set'}</strong>
          </div>
          <div className="info-row">
            <span>Firebase Project</span>
            <strong>saferoute-6a1bf</strong>
          </div>
          <div className="info-row">
            <span>Map Engine</span>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Navigation size={12} /> OpenStreetMap
            </strong>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-danger"
          onClick={onSignOut}
          style={{ width: '100%' }}
        >
          <LogOut size={16} />
          {t.signOut}
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            fontSize: 11,
            color: 'var(--text-muted)',
          }}
        >
          <ShieldCheck size={13} color="#10b981" />
          SIMATS Engineering • SafeRoute Unified Web &amp; Android
        </div>
      </div>
    </div>
  );
};
