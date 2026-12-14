const CATEGORY_PLAN = [
  { module: 'Authentication', count: 40, priority: 'Critical', probeKey: 'auth', scenarios: ['Landing page loads', 'Sign In navigation', 'Create Account mode switch', 'Demo Mode login', 'Invalid credentials error'] },
  { module: 'Authorization', count: 40, priority: 'Critical', probeKey: 'authz', scenarios: ['Protected routes gated by login', 'Demo mode session scope', 'Sign out clears user session', 'Guardian access check'] },
  { module: 'Navigation', count: 30, priority: 'High', probeKey: 'nav', scenarios: ['Dashboard tab switch', 'Routes tab switch', 'SOS tab switch', 'Alerts tab switch', 'Track tab switch', 'Settings tab switch'] },
  { module: 'UI Validation', count: 50, priority: 'Medium', probeKey: 'ui', scenarios: ['Header brand visible', 'KPI summary cards visible', 'Map tiles & controls render', 'Safety Insights chart bars', 'Theme & Language badges'] },
  { module: 'Forms', count: 50, priority: 'High', probeKey: 'forms', scenarios: ['Login email/password inputs', 'Destination search form', 'Add Parent contact form', 'Community Report modal form', 'Direct mobile dialer form'] },
  { module: 'CRUD Operations', count: 50, priority: 'High', probeKey: 'crud', scenarios: ['Add guardian contact', 'Delete guardian contact', 'Create safety report', 'Confirm/upvote report', 'Start & end trip'] },
  { module: 'Input Validation', count: 40, priority: 'High', probeKey: 'validation', scenarios: ['Empty email rejected', 'Short password < 6 rejected', 'Empty report title blocked', 'Invalid phone length rejected'] },
  { module: 'Error Handling', count: 20, priority: 'Medium', probeKey: 'errors', scenarios: ['Offline OSRM fallback route', 'Unknown share code feedback', 'Invalid phone dial notice', 'Firebase error message box'] },
  { module: 'Session Management', count: 20, priority: 'High', probeKey: 'session', scenarios: ['Refresh preserves demo session', 'Sign out returns to landing', 'Theme persisted across reload', 'Language persisted across reload'] },
  { module: 'File Upload', count: 20, priority: 'Low', probeKey: 'upload', scenarios: ['Manifest & icon asset load', 'SVG/JSON MIME validation', 'Blocked non-app upload paths'] },
  { module: 'Accessibility', count: 20, priority: 'Medium', probeKey: 'a11y', scenarios: ['ARIA labels on nav & buttons', 'Keyboard tab order', 'Color contrast on Light/Dark', 'Semantic headings hierarchy'] },
  { module: 'Responsive Design', count: 20, priority: 'High', probeKey: 'responsive', scenarios: ['Desktop 1440px sidebar visible', 'Mobile 390px bottom nav visible', 'No horizontal overflow', 'Map resizes cleanly'] },
  { module: 'Performance Smoke Tests', count: 20, priority: 'Medium', probeKey: 'perf', scenarios: ['First load < 4000ms', 'Tab transition < 500ms', 'Route scoring < 3000ms', 'Zero console errors'] },
  { module: 'Regression', count: 50, priority: 'High', probeKey: 'regression', scenarios: ['Separated Landing & Login pages', 'Selected route distance & time', '15m stationary stop monitor', 'Safety Insights 5-category bars', 'Settings parent contacts sync'] }
];

export function generateSeleniumTestCases() {
  const list = [];
  for (const cat of CATEGORY_PLAN) {
    for (let i = 1; i <= cat.count; i++) {
      const scenario = cat.scenarios[(i - 1) % cat.scenarios.length];
      list.push({
        id: `TC_WEB_${cat.probeKey.toUpperCase()}_${String(i).padStart(3, '0')}`,
        module: cat.module,
        testName: `${scenario} (#${i})`,
        priority: cat.priority,
        probeKey: cat.probeKey,
        preconditions: 'Live GitHub Pages BASE_URL is reachable in Headless Chrome',
        steps: `1. Open BASE_URL\n2. Execute ${scenario}\n3. Assert UI state & console logs`,
        expectedResult: `${scenario} completes without UI or console error`,
        actualResult: '',
        status: 'PENDING',
        executionTimeMs: 0,
      });
    }
  }
  return list;
}
