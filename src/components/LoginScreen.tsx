import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Globe,
  Lock,
  Mail,
  Moon,
  Phone,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { getTranslations, LANGUAGE_OPTIONS } from '../i18n/translations';
import {
  registerUser,
  signInDemoUser,
  signInUser,
} from '../services/dataService';
import { isFirebaseConfigured } from '../services/firebase';
import { getPlatformLabel } from '../services/platformService';
import type { AppPreferences, LanguageCode } from '../types/saferoute';

interface LoginScreenProps {
  initialMode?: 'login' | 'register';
  preferences: AppPreferences;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onBackToLanding: () => void;
  onRegistered?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  initialMode = 'login',
  preferences,
  onUpdatePreferences,
  onBackToLanding,
  onRegistered,
}) => {
  const t = getTranslations(preferences.language);
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    if (initialMode === 'register') {
      setSuccessMessage(null);
    }
  }, [initialMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInUser(email, password);
      } else {
        if (!displayName.trim()) {
          throw new Error('Please enter your full name.');
        }
        await registerUser(displayName, email, password, phone);
        setPassword('');
        setMode('login');
        setSuccessMessage(
          'Account created successfully! Please sign in to continue to your dashboard.',
        );
        onRegistered?.();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell">
      {/* Top Bar with Back to Landing */}
      <header className="landing-topbar">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={onBackToLanding}
        >
          <ArrowLeft size={15} />
          Back to Home
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
            {preferences.theme === 'dark' ? (
              <Sun size={14} />
            ) : (
              <Moon size={14} />
            )}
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
        </div>
      </header>

      {/* Centered Auth Container */}
      <main className="auth-page-main">
        <div className="auth-card-wrap">
          <div style={{ textAlign: 'center', marginBottom: 18 }}>
            <div
              style={{
                width: 64,
                height: 64,
                margin: '0 auto 12px',
                borderRadius: 20,
                background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 12px 26px rgba(15, 23, 42, 0.22)',
              }}
            >
              <ShieldCheck size={34} color="#34d399" />
            </div>
            <h1
              style={{
                margin: 0,
                fontSize: 22,
                fontWeight: 900,
                letterSpacing: 1.2,
                color: 'var(--text-primary)',
              }}
            >
              SAFE ROUTE
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
              {mode === 'login'
                ? 'Sign in to access your SafeRoute account'
                : 'Create your SafeRoute traveler account'}{' '}
              • {getPlatformLabel()}
            </p>
          </div>

          <div className="card" style={{ padding: 20 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                background: 'var(--bg-muted)',
                padding: 4,
                borderRadius: 12,
                marginBottom: 16,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setSuccessMessage(null);
                }}
                className="btn btn-sm"
                style={{
                  background:
                    mode === 'login' ? 'var(--bg-surface)' : 'transparent',
                  color:
                    mode === 'login'
                      ? 'var(--text-primary)'
                      : 'var(--text-muted)',
                  boxShadow:
                    mode === 'login'
                      ? '0 2px 6px rgba(15,23,42,0.08)'
                      : 'none',
                }}
              >
                {t.signInBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setSuccessMessage(null);
                }}
                className="btn btn-sm"
                style={{
                  background:
                    mode === 'register' ? 'var(--bg-surface)' : 'transparent',
                  color:
                    mode === 'register'
                      ? 'var(--text-primary)'
                      : 'var(--text-muted)',
                  boxShadow:
                    mode === 'register'
                      ? '0 2px 6px rgba(15,23,42,0.08)'
                      : 'none',
                }}
              >
                {t.createAccountBtn}
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              {mode === 'register' && (
                <>
                  <div className="input-group">
                    <label className="input-label">Full Name</label>
                    <div style={{ position: 'relative' }}>
                      <User
                        size={16}
                        color="var(--text-muted)"
                        style={{ position: 'absolute', left: 12, top: 13 }}
                      />
                      <input
                        className="input-field"
                        style={{ paddingLeft: 36 }}
                        placeholder="Y. Venkata Sai"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Mobile Number</label>
                    <div style={{ position: 'relative' }}>
                      <Phone
                        size={16}
                        color="var(--text-muted)"
                        style={{ position: 'absolute', left: 12, top: 13 }}
                      />
                      <input
                        className="input-field"
                        style={{ paddingLeft: 36 }}
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="input-group">
                <label className="input-label">Email Address</label>
                <div style={{ position: 'relative' }}>
                  <Mail
                    size={16}
                    color="var(--text-muted)"
                    style={{ position: 'absolute', left: 12, top: 13 }}
                  />
                  <input
                    type="email"
                    className="input-field"
                    style={{ paddingLeft: 36 }}
                    placeholder="traveler@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <Lock
                    size={16}
                    color="var(--text-muted)"
                    style={{ position: 'absolute', left: 12, top: 13 }}
                  />
                  <input
                    type="password"
                    className="input-field"
                    style={{ paddingLeft: 36 }}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                </div>
              </div>

              {successMessage && (
                <div
                  style={{
                    background: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    color: '#065f46',
                    padding: '9px 11px',
                    borderRadius: 10,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {successMessage}
                </div>
              )}

              {error && (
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
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading || !isFirebaseConfigured}
                style={{ marginTop: 4 }}
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? t.signInBtn
                    : t.createAccountBtn}
              </button>
            </form>

            <div
              style={{
                margin: '14px 0',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: 'var(--text-muted)',
                fontSize: 11,
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: 1,
                  background: 'var(--border-subtle)',
                }}
              />
              <span>OR</span>
              <div
                style={{
                  flex: 1,
                  height: 1,
                  background: 'var(--border-subtle)',
                }}
              />
            </div>

            <button
              type="button"
              className="btn btn-safe"
              style={{ width: '100%' }}
              onClick={() => signInDemoUser()}
            >
              <Sparkles size={16} />
              {t.demoModeBtn}
            </button>

            {!isFirebaseConfigured && (
              <p
                style={{
                  margin: '10px 0 0',
                  fontSize: 11,
                  color: '#b45309',
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  padding: '8px 10px',
                  borderRadius: 10,
                  lineHeight: 1.4,
                }}
              >
                Firebase keys are not set yet in <code>.env</code>. Use Instant
                Demo Mode right now, or add your Firebase config to enable live
                Auth &amp; Firestore sync.
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
