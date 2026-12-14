# SafeRoute Automation, Security, Performance & CI/CD Guide

## 1. Repository Structure Added

```text
├── .github/workflows/
│   ├── security-review.yml         # Semgrep, Trivy, Gitleaks, Dependency Review, Excel & Load checks
│   ├── deploy-and-test.yml         # Build -> GitHub Pages Deploy -> Live Selenium E2E -> Excel/HTML Reports
│   └── android-e2e.yml             # Gradle Debug APK -> Android Emulator -> Appium E2E -> Reports & History
├── Vulnerability Test Results/
│   ├── backend-inventory.md
│   ├── security-review.md
│   ├── executive-summary.md
│   ├── dependency-report.md
│   ├── performance-report.md
│   ├── remediation-guide.md
│   ├── k6-load-test.js             # Baseline (100 VUs/1m), Stress, Spike & Endurance profiles
│   ├── artillery-load-test.yml
│   ├── jmeter-test-plan.jmx
│   ├── package.json
│   └── generate-reports.mjs        # Generates endpoint-inventory.xlsx, findings.xlsx (6 sheets), test-cases.xlsx (470 cases)
├── selenium-automation/            # Node.js Live GitHub Pages Selenium Framework (470 test cases)
│   ├── config/env.js               # Strictly enforces non-localhost live BASE_URL
│   ├── drivers/chromeDriver.js
│   ├── pages/                      # Page Object Model (Landing, Login, Dashboard, Routes, SOS, Alerts, Track, Settings)
│   ├── data/testCases420.js
│   ├── utils/                      # Logger, screenshot, wait/retry helpers, Excel + HTML + JSON + MD report generator
│   └── tests/runAllTests.js
└── appium-automation/              # Appium Android UiAutomator2 Framework (530 test cases)
    ├── config/appium.config.js
    ├── drivers/androidDriver.js
    ├── pages/                      # Mobile POM
    ├── data/mobileTestCases420.js
    ├── listeners/retryListener.js
    ├── utils/                      # Logger, screenshot, 7-sheet Excel + HTML + JSON + MD report generator
    └── runners/runAndroidE2E.js
```

---

## 2. GitHub Repository & GitHub Pages Setup

1. Open **`https://github.com/Venkatsai4321/safe-route/settings/pages`**.
2. Under **Build and deployment -> Source**, select **`GitHub Actions`**.
3. Under **Settings -> Secrets and variables -> Actions -> Repository secrets**, add (optional for live Firebase in CI; without them the deployed site automatically supports Demo Mode):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_MEASUREMENT_ID`
4. Live Deployment URL:
   **`https://venkatsai4321.github.io/safe-route/`**

---

## 3. Local Execution Commands

### A. Generate Security & API Excel Workbooks (470 Test Cases)
```powershell
cd "Vulnerability Test Results"
npm install
npm run generate
```

### B. Run Baseline Load Test (100 Concurrent Users for 1 Minute)
```powershell
# Using k6
k6 run -e BASE_URL=https://venkatsai4321.github.io/safe-route/ "Vulnerability Test Results/k6-load-test.js"

# Or Stress / Spike / Endurance modes:
k6 run -e TEST_MODE=stress -e BASE_URL=https://venkatsai4321.github.io/safe-route/ "Vulnerability Test Results/k6-load-test.js"
k6 run -e TEST_MODE=spike -e BASE_URL=https://venkatsai4321.github.io/safe-route/ "Vulnerability Test Results/k6-load-test.js"

# Using Artillery
npx artillery run "Vulnerability Test Results/artillery-load-test.yml"
```

### C. Run Live Selenium E2E Tests (Never Localhost)
```powershell
cd selenium-automation
npm install
$env:BASE_URL="https://venkatsai4321.github.io/safe-route/"
npm run test:live
```
Outputs generated in `Test Results/`:
- `Excel/Automation_Test_Report.xlsx` (6 sheets), `Passed_Test_Cases.xlsx`, `Failed_Test_Cases.xlsx`, `Summary_Report.xlsx`
- `HTML/execution-report.html`, `HTML/dashboard.html`
- `JSON/execution-results.json`, `Summary/summary.md`, `Screenshots/`, `Logs/`

### D. Run Appium Android E2E Tests (530 Test Cases)
1. Start Appium server in one terminal:
   ```powershell
   npm install -g appium
   appium driver install uiautomator2
   appium --address 127.0.0.1 --port 4723 --relaxed-security
   ```
2. With an Android Emulator or USB device (`adb devices`) connected:
   ```powershell
   cd appium-automation
   npm install
   $env:ANDROID_UDID="99e5e54f6068"
   npm run test:android
   ```
Outputs generated in `appium-automation/Test Results/`:
- `Excel/Automation_Test_Report.xlsx` (7 sheets), `Passed_Test_Cases.xlsx`, `Failed_Test_Cases.xlsx`, `Execution_Summary.xlsx`
- `HTML/execution-report.html`, `HTML/dashboard.html`, `HTML/trends.html`
- `JSON/execution-results.json`, `Summary/summary.md`, `Screenshots/`, `Logs/`

---

## 4. Troubleshooting
- **GitHub Pages 404 on assets**: `vite.config.ts` uses `VITE_BASE_PATH=/safe-route/` during the Pages workflow build and relative `./icon.svg` / `./manifest.json`.
- **Selenium `FORBIDDEN BASE_URL` error**: `selenium-automation/config/env.js` intentionally blocks `localhost`/`127.0.0.1` so tests run exclusively against the live GitHub Pages deployment.
- **Appium WebView context**: `androidDriver.js` automatically switches into `WEBVIEW_com.saferoute.app` when exposed by the debug APK.
