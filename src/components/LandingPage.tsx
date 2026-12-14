import React from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Globe,
  LogIn,
  Moon,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import { getTranslations, LANGUAGE_OPTIONS } from '../i18n/translations';
import { getPlatformLabel } from '../services/platformService';
import type { AppPreferences, LanguageCode } from '../types/saferoute';

interface LandingPageProps {
  preferences: AppPreferences;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onNavigateAuth: (mode: 'login' | 'register') => void;
  onStartDemo: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  preferences,
  onUpdatePreferences,
  onNavigateAuth,
  onStartDemo,
}) => {
  const t = getTranslations(preferences.language);

  return (
    <div className="login-shell">
      {/* Top Navigation Bar */}
      <header className="landing-topbar">
        <div className="brand-row">
          <div
            className="brand-badge"
            style={{
              background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
              border: 'none',
            }}
          >
            <ShieldCheck size={20} color="#34d399" />
          </div>
          <div>
            <div
              style={{
                fontSize: 16,
                fontWeight: 900,
                letterSpacing: 1,
                color: 'var(--text-primary)',
              }}
            >
              SAFEROUTE
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {getPlatformLabel()}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() =>
              onUpdatePreferences({
                theme: preferences.theme === 'dark' ? 'light' : 'dark',
              })
            }
            aria-label="Toggle Theme"
          >
            {preferences.theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            <span className="hide-xs">
              {preferences.theme === 'dark' ? t.themeLight : t.themeDark}
            </span>
          </button>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-input)',
              borderRadius: 10,
              padding: '5px 8px',
            }}
          >
            <Globe size={14} color="var(--text-muted)" />
            <select
              aria-label="Language"
              value={preferences.language}
              onChange={(e) =>
                onUpdatePreferences({
                  language: e.target.value as LanguageCode,
                })
              }
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                fontSize: 12,
                fontWeight: 600,
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigateAuth('login')}
          >
            <LogIn size={14} />
            {t.signInBtn}
          </button>
        </div>
      </header>

      {/* Dedicated Landing Content */}
      <main className="landing-main">
        <section className="landing-hero-section">
          <span className="landing-eyebrow">
            <ShieldCheck size={13} />
            SIMATS ENGINEERING • TECH STAR SUMMIT
          </span>

          <h1 className="landing-title">{t.heroHeadline}</h1>

          <p className="landing-subtitle">{t.heroSubheadline}</p>

          <div className="landing-cta-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigateAuth('login')}
            >
              <LogIn size={17} />
              {t.signInBtn}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => onNavigateAuth('register')}
            >
              {t.createAccountBtn}
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="btn btn-safe"
              onClick={onStartDemo}
            >
              <Sparkles size={16} />
              {t.demoModeBtn}
            </button>
          </div>
        </section>

        {/* Metrics Row */}
        <section className="landing-stats-grid">
          {[
            { value: '95%', label: 'Safe Route Accuracy', color: '#059669' },
            { value: '20%', label: 'Faster Rerouting', color: '#2563eb' },
            { value: '80%', label: 'Risk Reduction', color: '#059669' },
            { value: '24/7', label: 'Guardian SOS Sync', color: '#dc2626' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="card"
              style={{ padding: '16px 12px', textAlign: 'center' }}
            >
              <div style={{ fontSize: 24, fontWeight: 900, color: stat.color }}>
                {stat.value}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  marginTop: 4,
                }}
              >
                {stat.label}
              </div>
            </div>
          ))}
        </section>

        {/* Core Capabilities Grid */}
        <section className="landing-features-grid">
          <div
            className="card"
            style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: 16 }}
          >
            <Navigation size={22} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                Safe Route Scoring &amp; Night Mode
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                Evaluates OpenStreetMap corridors against crime, poor lighting &amp; accident reports with one-tap Safe Haven routing.
              </div>
            </div>
          </div>

          <div
            className="card"
            style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: 16 }}
          >
            <ShieldAlert size={22} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                Instant SOS, Siren &amp; Direct Call
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                Broadcasts live GPS alerts to trusted guardians, activates a deterrent siren, or places instant emergency calls.
              </div>
            </div>
          </div>

          <div
            className="card"
            style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: 16 }}
          >
            <Bell size={22} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                Community Hazard Map
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                Pin and verify live safety updates—dark zones, road hazards, crime alerts, and 24x7 police outposts.
              </div>
            </div>
          </div>

          <div
            className="card"
            style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: 16 }}
          >
            <CheckCircle2 size={22} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                Live Tracking &amp; Safe Check-In
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                Share trip codes (`SR-XXXX`) with family, use scheduled check-in timers, and confirm safe arrival.
              </div>
            </div>
          </div>
        </section>

        <footer
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            paddingTop: 12,
            borderTop: '1px solid var(--border-subtle)',
            fontSize: 12,
            color: 'var(--text-muted)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Smartphone size={14} /> Unified React + Capacitor UI for Web &amp; Android
          </span>
          <span>Firebase Backend: saferoute-6a1bf</span>
        </footer>
      </main>
    </div>
  );
};
