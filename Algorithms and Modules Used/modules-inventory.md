# Modules & Dependencies Inventory

This document catalogs every module, UI component, service, backend security/trigger module, Capacitor native bridge, and external package/API used across **SafeRoute** (Web + Android).

---

## 1. Application Entry & Type System

| Module | File Path | Responsibility |
| --- | --- | --- |
| Root Controller & State Orchestrator | `src/App.tsx` | Manages auth session (`LandingPage` / `LoginScreen` / authenticated workspace), theme/language preferences, GPS watcher, stationary stop watchdog, active tab routing, and real-time subscriptions |
| Domain Type Definitions | `src/types/saferoute.ts` | TypeScript interfaces & union types: `AppTab`, `ThemeMode`, `LanguageCode`, `AppPreferences`, `ReportCategory`, `ReportSeverity`, `LatLng`, `UserProfile`, `GuardianContact`, `SafetyReport`, `TripSession`, `SosAlert`, `RouteOption`, `GeocodedPlace` |
| Shared Design System & Responsive Styles | `src/index.css` | Light/Dark CSS custom properties (`[data-theme='dark']`), desktop sidebar + mobile bottom-nav breakpoints (`860px`), Leaflet overrides, SOS pulsing ring keyframes, modal sheets |
| Seed / Demo Data Module | `src/data/seedData.ts` | Default coordinates (`DEFAULT_CENTER`: `13.0285, 80.017`), `DEMO_GUARDIANS`, `DEMO_REPORTS` (5 corridor records), `DEMO_PAST_TRIPS` (`SR-9521`) |
| Multi-Language i18n Module | `src/i18n/translations.ts` | Localization dictionary (`TRANSLATIONS`, `LANGUAGE_OPTIONS`, `getTranslations`) supporting **English (`en`)**, **Hindi (`hi`)**, **Tamil (`ta`)**, and **Telugu (`te`)** |

---

## 2. Frontend UI Modules (`src/components/`)

| Component | File Path | Key Features & Responsibilities |
| --- | --- | --- |
| `LandingPage` | `src/components/LandingPage.tsx` | Dedicated public entry page with theme switcher, language selector, metrics cards (`95%`, `20%`, `80%`, `24/7`), feature showcase, and navigation to Sign In, Create Account, or Instant Demo Mode |
| `LoginScreen` | `src/components/LoginScreen.tsx` | Dedicated Sign In / Create Account form backed by Firebase Auth, registration redirect notice (`onRegistered`), theme/language bar, and Back to Home control |
| `DashboardTab` | `src/components/DashboardTab.tsx` | Status hero banner, Night Travel Mode indicator, 4 KPI tiles (Route Safety, Guardians, Active Alerts, Trips Logged), 2x2 Quick Actions grid, Nearest Safe Haven shortcut, live surroundings map, active/recent alerts & emergency numbers |
| `RoutesTab` | `src/components/RoutesTab.tsx` | Place search (`Nominatim`), origin/destination pin & swap, Night Mode toggle, Safe Haven shortcut, ranked multi-route cards (`evaluateRoutesSafety`), Selected Route Travel Details (Distance, Time Needed, ETA, Cab/Bike/Walk estimates), and Start Safe Trip action |
| `SosTab` | `src/components/SosTab.tsx` | 3-second countdown SOS trigger with haptic pulse, live beacon map, direct quick-dialer input (`tel:` real phone call), SOS reason & optional note, SMS/WhatsApp/Email/GPS sharing buttons, deterrent Loud Siren toggle, guardian CRUD, SOS alert log, and India emergency shortcuts (`112`, `100`, `108`, `1091`) |
| `AlertsTab` | `src/components/AlertsTab.tsx` | Interactive tap-to-pin Leaflet map + modal form to report `crime`, `accident`, `lighting`, `hazard`, `harassment`, or `safe_haven` incidents; category filters; duplicate-proof community confirmation (`Upvote`); and owner resolution |
| `TrackTab` | `src/components/TrackTab.tsx` | Live active trip tracker with remaining distance (`haversineMeters`), `SR-XXXX` share code sharing/copying, `15m`/`30m` Safe Check-In timer, Stop-Travel Monitor display & reset/test controls, Guardian Live Tracker lookup by share code, Recent Trips log, and **Safety Insights** analytics bars |
| `SettingsTab` | `src/components/SettingsTab.tsx` | Parents & Emergency Alert Contacts manager (Call/SMS/WhatsApp/Email quick test actions), Emergency Medical & Home Info (`bloodGroup`, `homeAddress`), SOS & Stationary Auto-Alert controls (`10m`/`15m`/`20m`/`30m`), Light/Dark/System Theme selector, 4-language selector, and account info |
| `MapView` | `src/components/MapView.tsx` | Reusable Leaflet OpenStreetMap renderer with `ResizeObserver` responsiveness, route polylines colored by risk tier, severity-coded report pins with popups, origin/destination/user markers, and click-to-pin callbacks |

---

## 3. Core Service Modules (`src/services/`)

| Service Module | File Path | Exported Capabilities |
| --- | --- | --- |
| Firebase Initialization | `src/services/firebase.ts` | Validates Vite env config (`VITE_FIREBASE_*`), initializes `FirebaseApp`, `Auth`, `Firestore`, and optional `Analytics` (`isSupported()`) |
| Data & Auth Persistence | `src/services/dataService.ts` | `subscribeAuthUser`, `signInUser`, `registerUser`, `signInDemoUser`, `signOutUser`, `subscribeSafetyReports`, `createSafetyReport`, `confirmSafetyReport`, `resolveSafetyReport`, `subscribeGuardians`, `addGuardianContact`, `deleteGuardianContact`, `subscribeUserTrips`, `startSafeTrip`, `updateTripLocation`, `markTripArrived`, `cancelActiveTrip`, `findTripByShareCode`, `subscribeSosAlerts`, `triggerSosAlert`, `resolveSosAlert` |
| Spatial Routing & Geocoding | `src/services/mapService.ts` | `haversineMeters`, `minDistanceToRouteMeters`, `evaluateRoutesSafety`, `fetchCandidateRoutes`, `estimateTravelModes`, `findNearestSafeHaven`, `searchPlaces`, `reverseGeocode`, `formatDistance`, `formatDuration` |
| Cross-Platform Native Bridge | `src/services/platformService.ts` | Abstracts Web & Capacitor 6 Android APIs: GPS (`getCurrentLocation`, `watchLiveLocation`), `initNativeShell` (StatusBar), `triggerSosHaptics`, `shareSafetyMessage`, `placePhoneCall` (`tel:`), `buildGuardianSmsUri` (`sms:`), `buildGuardianEmailUri` (`mailto:`), `buildWhatsAppUri` (`wa.me`), `showLocalAlertNotification` |
| User Preferences Store | `src/services/preferencesService.ts` | `loadPreferences`, `savePreferences`, `resolveTheme`, `applyThemeToDocument` (`saferoute_preferences` in `localStorage`) |
| Emergency Audio Synthesizer | `src/services/sirenService.ts` | `startEmergencySiren`, `stopEmergencySiren`, `isSirenActive` (Web Audio `AudioContext` + `OscillatorNode`) |

---

## 4. Firebase Backend & Cloud Functions Modules

| Module | File Path | Description |
| --- | --- | --- |
| Firestore Security Rules (`v2`) | `firestore.rules` | Strict owner/guardian RBAC, coordinate bounds (`-90..90`, `-180..180`), string length checks, immutable field guards, duplicate-proof upvote rules (`confirmedBy`), state transition guards (`trips`, `sosAlerts`), and `allow read, write: if false;` default-deny |
| Composite Indexes | `firestore.indexes.json` | 8 composite indexes across `safetyReports`, `trips` (by `userId`, `guardianUids`, `guardianEmails`, `shareCode`), and `sosAlerts` |
| Firebase Project & Hosting Config | `firebase.json`, `.firebaserc` | Project `saferoute-6a1bf`, SPA hosting rewrites (`dist/`), functions codebase `default` |
| SOS Dispatch Cloud Function | `functions/src/index.ts` | Firestore `onDocumentCreated('sosAlerts/{alertId}')` trigger (`dispatchSosNotifications`) sending emergency emails via `nodemailer` SMTP, SMS & WhatsApp alerts via Twilio REST API, and recording audit entries in `sosAlerts/{alertId}/dispatchLogs` |

---

## 5. Android Mobile Container (`android/` & Capacitor 6 Plugins)

- **Native Package ID:** `com.saferoute.app` (`capacitor.config.ts`, `google-services.json`, `android/app/google-services.json`)
- **Manifest Permissions & Queries (`android/app/src/main/AndroidManifest.xml`):** `INTERNET`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, `<intent>` queries for `android.intent.action.DIAL` (`tel:`) and `android.intent.action.SENDTO` (`sms:`).
- **Capacitor Plugins Installed (`package.json`):**
  - `@capacitor/core` (`^6.2.0`) & `@capacitor/android` (`^6.2.0`)
  - `@capacitor/app` (`^6.0.2`)
  - `@capacitor/geolocation` (`^6.0.1`)
  - `@capacitor/haptics` (`^6.0.2`)
  - `@capacitor/share` (`^6.0.3`)
  - `@capacitor/status-bar` (`^6.0.2`)

---

## 6. External APIs & Software Packages

### Frontend & Build Packages (`package.json`)
- **UI & Mapping:** `react` (`^18.3.1`), `react-dom` (`^18.3.1`), `leaflet` (`^1.9.4`), `lucide-react` (`^0.460.0`)
- **Backend SDK:** `firebase` (`^11.0.2`)
- **Build & Tooling:** `vite` (`^5.4.11`), `@vitejs/plugin-react` (`^4.3.4`), `typescript` (`^5.6.3`), `exceljs` (`^4.4.0` devDependency for QA reporting)

### Cloud Functions Packages (`functions/package.json`)
- `firebase-admin` (`^13.0.1`), `firebase-functions` (`^6.1.1`), `nodemailer` (`^6.9.16`)

### External HTTP/Map APIs
- **OpenStreetMap Tile Server:** `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`
- **OSRM Driving Directions API:** `https://router.project-osrm.org/route/v1/driving/...`
- **OpenStreetMap Nominatim Geocoder:** `/search` & `/reverse` on `https://nominatim.openstreetmap.org`
- **SMTP & Twilio Messaging (Cloud Functions):** `nodemailer` SMTP transport & `https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json`

---

## 7. QA Automation, Security & CI/CD Modules

| Module / Folder | Purpose |
| --- | --- |
| `selenium-automation/` | Node.js + `selenium-webdriver` (`^4.25.0`) + `exceljs` POM framework executing `470` Web E2E test cases and generating `Test Results/` Excel, HTML, JSON, Logs, Screenshots, and Markdown summaries |
| `appium-automation/` | Node.js + `webdriverio` (`^9.4.0`) + `exceljs` Android E2E framework covering `510` mobile test cases, Gradle debug APK verification, and `appium-automation/Test Results/` workbooks |
| `Vulnerability Test Results/` | Backend security audit, API endpoint inventory (`endpoint-inventory.xlsx`), findings (`findings.xlsx`), `465+` structured security/API test cases (`test-cases.xlsx`), and load scripts (`k6`, `Artillery`, `JMeter`) |
| `scripts/run-ci-suite.mjs` & `scripts/compile-master-report.mjs` | Unified CI runner & Master QA report compiler producing `SafeRoute_Master_QA_Report.xlsx`, `execution-report.html`, and `$GITHUB_STEP_SUMMARY` |
| `.github/workflows/ci.yml` & `.github/workflows/security-review.yml` | Parallel GitHub Actions pipelines for Unit/API, Validation, Selenium, Appium, 100-VU Baseline Load Testing, Deployment Status, Master Report Compilation, GitHub Pages deployment, and Trivy/Semgrep/Gitleaks security scans |
