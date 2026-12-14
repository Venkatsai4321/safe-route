# SafeRoute — Algorithms & Modules Used

This folder documents every **core algorithm**, **software module**, **Firebase backend rule/function**, **Capacitor native Android bridge**, and **external integration** used in the **SafeRoute Smart Travel Safety App** (`com.saferoute.app` / `saferoute-6a1bf`).

> [!NOTE]
> All documentation in this folder reflects exact symbol names, constants, thresholds, and file paths implemented in the project codebase without modifying any application source files.

## Folder Contents

| Document | Description |
| --- | --- |
| [algorithms.md](./algorithms.md) | Mathematical formulas, step-by-step logic, thresholds, and complexity analysis of all 9 algorithms implemented in SafeRoute |
| [modules-inventory.md](./modules-inventory.md) | Complete module-by-module inventory across Frontend UI, Services, Data & i18n, Firebase Cloud Backend, Android Capacitor, and External APIs/Packages |

## High-Level System & Algorithm Architecture

```mermaid
flowchart LR
    UI["Shared React UI (Landing, Login, 6 Workspace Tabs)"] --> MapMod["mapService.ts (Haversine, Route Safety, OSRM, Nominatim)"]
    UI --> DataMod["dataService.ts (Firebase Auth, Firestore + Demo Cache)"]
    UI --> Watchdog["App.tsx Stationary Stop Monitor (35m Movement + 15m Auto-SOS)"]
    UI --> PlatformMod["platformService.ts (Web + Capacitor Android Native APIs)"]
    UI --> SirenMod["sirenService.ts (Web Audio Sawtooth Sweep)"]
    DataMod --> Rules["firestore.rules + firestore.indexes.json"]
    DataMod --> CloudFn["functions/src/index.ts (SMTP Email + Twilio SMS/WhatsApp)"]
    PlatformMod --> Android["Capacitor 6 Android APK (GPS, Dialer, SMS, Haptics, Share)"]
```
