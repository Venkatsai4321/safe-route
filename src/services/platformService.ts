import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import { DEFAULT_CENTER } from '../data/seedData';
import type { LatLng } from '../types/saferoute';

export const isNativeAndroid =
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export function getPlatformLabel(): string {
  if (Capacitor.isNativePlatform()) {
    return `Android App (${Capacitor.getPlatform()})`;
  }
  return 'Web App';
}

export async function initNativeShell(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#0f172a' });
  } catch {
    // Ignore on platforms where StatusBar plugin is unavailable
  }
}

export function subscribeAppResume(onResume: () => void): () => void {
  const onVis = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      onResume();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVis);
  }

  let nativeRemoved = false;
  let removeNative: (() => void) | null = null;
  if (Capacitor.isNativePlatform()) {
    void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) onResume();
    }).then((handle) => {
      if (nativeRemoved) {
        void handle.remove();
      } else {
        removeNative = () => {
          void handle.remove();
        };
      }
    });
  }

  return () => {
    nativeRemoved = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVis);
    }
    removeNative?.();
  };
}

export interface LocationResult {
  coords: LatLng;
  isLiveGps: boolean;
  accuracyMeters?: number;
}

export async function getCurrentLocation(
  enableHighAccuracy = true,
): Promise<LocationResult> {
  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await Geolocation.requestPermissions();
      if (perm.location !== 'denied') {
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy,
          timeout: 8000,
        });
        return {
          coords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          isLiveGps: true,
          accuracyMeters: pos.coords.accuracy,
        };
      }
    } else if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy,
          timeout: 7000,
          maximumAge: 15000,
        });
      });
      return {
        coords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        isLiveGps: true,
        accuracyMeters: pos.coords.accuracy,
      };
    }
  } catch {
    // Fall back to default center when GPS permission is denied or unavailable
  }

  return {
    coords: { ...DEFAULT_CENTER },
    isLiveGps: false,
  };
}

export async function watchLiveLocation(
  onUpdate: (coords: LatLng) => void,
  enableHighAccuracy = true,
): Promise<() => void> {
  if (Capacitor.isNativePlatform()) {
    const watchId = await Geolocation.watchPosition(
      { enableHighAccuracy },
      (pos) => {
        if (pos) {
          onUpdate({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        }
      },
    );
    return () => {
      void Geolocation.clearWatch({ id: watchId });
    };
  }

  if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        onUpdate({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        // Ignore transient watch errors
      },
      { enableHighAccuracy, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }

  return () => undefined;
}

export async function triggerSosHaptics(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Haptics.impact({ style: ImpactStyle.Heavy });
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([220, 100, 220, 100, 350]);
    }
  } catch {
    // Ignore unsupported vibration hardware
  }
}

export async function shareSafetyMessage(
  title: string,
  text: string,
  url?: string,
): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, url, dialogTitle: title });
      return 'shared';
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text, url });
      return 'shared';
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
      return 'copied';
    }
  } catch {
    // Fallback to clipboard copy if native share sheet was cancelled
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
        return 'copied';
      }
    } catch {
      return 'failed';
    }
  }
  return 'failed';
}

export function sanitizePhoneNumber(raw: string): string {
  return raw.replace(/[^\d+]/g, '');
}

export function placePhoneCall(rawPhone: string): boolean {
  const cleaned = sanitizePhoneNumber(rawPhone);
  if (cleaned.length < 3) return false;

  const telUrl = `tel:${cleaned}`;
  if (typeof document !== 'undefined') {
    const link = document.createElement('a');
    link.href = telUrl;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  }
  return false;
}

export function openExternalUri(uri: string): boolean {
  if (typeof document === 'undefined' || !uri) return false;
  const link = document.createElement('a');
  link.href = uri;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

export function buildGuardianSmsUri(phones: string[], body: string): string {
  const cleaned = Array.from(
    new Set(phones.map(sanitizePhoneNumber).filter((p) => p.length >= 3)),
  );
  const encodedBody = encodeURIComponent(body);
  return cleaned.length > 0
    ? `sms:${cleaned.join(',')}?body=${encodedBody}`
    : `sms:?body=${encodedBody}`;
}

export function buildGuardianEmailUri(
  emails: string[],
  subject: string,
  body: string,
): string {
  const cleaned = Array.from(
    new Set(emails.map((e) => e.trim()).filter((e) => e.includes('@'))),
  );
  const to = cleaned.join(',');
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildWhatsAppUri(rawPhone: string, body: string): string {
  const digitsOnly = rawPhone.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(body);
  return digitsOnly.length >= 7
    ? `https://wa.me/${digitsOnly}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export async function showLocalAlertNotification(
  title: string,
  body: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  try {
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }
    if (perm === 'granted') {
      new Notification(title, { body, icon: '/icon.svg' });
      return true;
    }
  } catch {
    // Ignore unsupported notification environments
  }
  return false;
}
