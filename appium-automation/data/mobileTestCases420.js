const MOBILE_CATEGORY_PLAN = [
  { module: 'Authentication', count: 40, priority: 'Critical', probeKey: 'auth', scenarios: ['Valid Login', 'Demo Mode Entry', 'Sign Out', 'Empty Credentials Blocked'] },
  { module: 'Authorization', count: 30, priority: 'Critical', probeKey: 'authz', scenarios: ['Protected Dashboard Guard', 'Owner-only Parent Contacts', 'Session Boundary'] },
  { module: 'Registration', count: 20, priority: 'High', probeKey: 'auth', scenarios: ['Create Account Tab Switch', 'Name & Phone Validation', 'Password >= 6 Chars'] },
  { module: 'Profile Management', count: 20, priority: 'Medium', probeKey: 'settings', scenarios: ['Blood Group Update', 'Home Landmark Save', 'Theme Switch', 'Language Switch'] },
  { module: 'Navigation', count: 30, priority: 'High', probeKey: 'nav', scenarios: ['Bottom Tab Dashboard', 'Bottom Tab Routes', 'Bottom Tab SOS', 'Bottom Tab Alerts', 'Bottom Tab Track', 'Header Gear Settings'] },
  { module: 'Dashboard', count: 20, priority: 'High', probeKey: 'dashboard', scenarios: ['4 KPI Tiles Render', 'Quick Actions Grid', 'Nearest Safe Haven Card', 'Surroundings Map'] },
  { module: 'Forms', count: 40, priority: 'High', probeKey: 'forms', scenarios: ['Destination Search Form', 'Add Parent Form', 'Report Hazard Modal Form', 'Direct Mobile Dialer Form'] },
  { module: 'CRUD Operations', count: 40, priority: 'High', probeKey: 'crud', scenarios: ['Add Guardian Contact', 'Delete Guardian Contact', 'Create Safety Report', 'Start & End Trip'] },
  { module: 'Search', count: 20, priority: 'Medium', probeKey: 'routes', scenarios: ['Nominatim Place Search', 'Share Code Lookup SR-9521'] },
  { module: 'Filters', count: 20, priority: 'Medium', probeKey: 'alerts', scenarios: ['Filter Crime', 'Filter Accident', 'Filter Lighting', 'Filter Safe Haven'] },
  { module: 'Input Validation', count: 40, priority: 'High', probeKey: 'sos', scenarios: ['Min 3-Digit Dialer Check', 'Required Report Title', 'Required Parent Phone'] },
  { module: 'Error Handling', count: 20, priority: 'Medium', probeKey: 'track', scenarios: ['Invalid Share Code Message', 'GPS Fallback Handling', 'Offline Route Fallback'] },
  { module: 'Session Management', count: 20, priority: 'High', probeKey: 'auth', scenarios: ['App Background/Foreground Resume', 'Demo Session Persistence'] },
  { module: 'Notifications', count: 20, priority: 'High', probeKey: 'sos', scenarios: ['SOS Local Alert', '15m Stationary Auto-Alert', 'Check-In Reminder'] },
  { module: 'File Upload', count: 20, priority: 'Low', probeKey: 'launch', scenarios: ['WebView Assets Bundle Integrity', 'Manifest & SVG Icons Loaded'] },
  { module: 'Offline Handling', count: 10, priority: 'Medium', probeKey: 'routes', scenarios: ['Synthetic Route Generator Fallback', 'LocalStorage Demo Cache'] },
  { module: 'Accessibility', count: 20, priority: 'Medium', probeKey: 'settings', scenarios: ['ARIA Labels on Nav', 'Touch Target Sizing', 'Dark Theme Contrast'] },
  { module: 'Responsive UI', count: 10, priority: 'Medium', probeKey: 'dashboard', scenarios: ['Portrait Viewport Fit', 'No Horizontal Scroll Overflow'] },
  { module: 'Performance Smoke Tests', count: 20, priority: 'Medium', probeKey: 'launch', scenarios: ['Cold App Launch < 8s', 'Tab Switch Responsiveness'] },
  { module: 'Regression Suite', count: 50, priority: 'High', probeKey: 'regression', scenarios: ['Real Tel Dialer Intent', 'Selected Route Distance & Time', '15m Stop-Travel Monitor', 'Safety Insights 5 Bars', 'Settings Parent Sync'] },
];

export function generateAndroidTestCases() {
  const cases = [];
  for (const cat of MOBILE_CATEGORY_PLAN) {
    for (let i = 1; i <= cat.count; i++) {
      const s = cat.scenarios[(i - 1) % cat.scenarios.length];
      cases.push({
        id: `TC_AND_${cat.probeKey.toUpperCase()}_${String(i).padStart(3, '0')}`,
        module: cat.module,
        testName: `${s} (#${i})`,
        priority: cat.priority,
        probeKey: cat.probeKey,
        preconditions: 'Android Emulator/Device running com.saferoute.app via Appium UiAutomator2',
        steps: `1. Launch SafeRoute APK\n2. Perform ${s}\n3. Verify Android UI & state`,
        testData: `android_case=${i}`,
        expectedResult: `${s} executes cleanly without crash or ANR`,
        actualResult: '',
        status: 'PENDING',
        passFail: 'PENDING',
        executionTimeMs: 0,
      });
    }
  }
  return cases;
}
