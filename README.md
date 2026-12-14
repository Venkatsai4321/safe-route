# SafeRoute — Smart Travel Safety App (Web & Android)

A unified **React + TypeScript + Capacitor + OpenStreetMap + Firebase** application where **both Web and Android share the exact same UI codebase**.

## Architecture

- **Unified Frontend (`src/`)**: React 18 + TypeScript + Vite + custom mobile-first CSS (`max-width: 480px` centered frame on desktop web, full-bleed native shell on mobile web & Android).
- **Android Packaging**: Capacitor 6 (`capacitor.config.ts`, `appId: com.saferoute.app`) wrapping the identical compiled `dist/` UI with native `@capacitor/geolocation`, `@capacitor/haptics`, `@capacitor/share`, and `@capacitor/status-bar`.
- **Maps & Safe Routing**: OpenStreetMap (`leaflet`), Nominatim geocoding, OSRM alternative road routing, and a corridor safety scoring algorithm (`src/services/mapService.ts`) that scores routes against active community crime, accident, lighting, and safe-haven reports.
- **Firebase Backend (`saferoute-6a1bf`)**:
  - Web config in `.env` and Android config in `google-services.json` (auto-copied to `android/app/google-services.json` by `android:init` / `android:sync`).
  - Firebase Authentication (Email/Password) & Analytics (`G-G8X2QHMJ5C`)
  - Cloud Firestore (`users`, `users/{uid}/guardians`, `safetyReports`, `trips`, `sosAlerts`)
  - Production security rules (`firestore.rules`) & composite indexes (`firestore.indexes.json`)
  - Firebase Hosting config (`firebase.json`)

---

## 1. Install Dependencies

```bash
npm install
```

## 2. Deploy Firestore Rules & Indexes (`saferoute-6a1bf`)

1. In [Firebase Console](https://console.firebase.google.com/project/saferoute-6a1bf):
   - Make sure **Authentication -> Sign-in method -> Email/Password** is enabled.
   - Make sure **Cloud Firestore** database is created.
2. Deploy rules & indexes:

```bash
npx firebase login
npx firebase deploy --only firestore:rules,firestore:indexes
```

---

## 3. Run & Deploy the Web App

```bash
# Start local development server
npm run dev

# Build production web bundle
npm run build

# Optional: Deploy web app to Firebase Hosting
npx firebase deploy --only hosting
```

---

## 4. Build the Android App (Capacitor)

Make sure **Android Studio** and the **Android SDK** are installed.

```bash
# 1. Build the React web bundle
npm run build

# 2. Generate the native Android project (first time only)
npm run android:init

# 3. Sync web bundle & Capacitor plugins into android/
npm run android:sync
```

### Add Android Location Permissions

Open `android/app/src/main/AndroidManifest.xml` and ensure these permissions exist inside `<manifest>`:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```

Then open in Android Studio to run on a phone/emulator or build a signed APK:

```bash
npm run android:open
```

---

## 5. Automated SOS Email & SMS Alerts (Cloud Functions)

When an SOS is created in `sosAlerts/{alertId}`, `functions/src/index.ts` (`dispatchSosNotifications`) automatically reads all saved phone numbers and emails from `users/{uid}/guardians` and dispatches Email (via SMTP) and SMS (via Twilio) alerts.

*(Requires Firebase Blaze plan to deploy Cloud Functions. On the free Spark plan, the app still provides local Notifications plus one-tap `sms:` and `mailto:` dispatch to all added guardians.)*

```bash
cd functions
npm install
cp .env.example .env   # Fill in SMTP_USER / SMTP_PASS and optional TWILIO_* keys
cd ..
npx firebase deploy --only functions
```
