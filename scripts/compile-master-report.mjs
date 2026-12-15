import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const artifactsDir = path.join(repoRoot, 'ci-artifacts');
const outRoot = path.join(repoRoot, 'dist', 'reports');
const latestDir = path.join(outRoot, 'latest');

fs.mkdirSync(latestDir, { recursive: true });

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

async function compile() {
  const suites = [];
  let loadMetrics = null;

  const unitJson = readJsonSafe(path.join(artifactsDir, 'unit-api', 'results.json'));
  if (unitJson) {
    suites.push({
      name: 'Unit Tests — API & Security',
      total: unitJson.total || 0,
      passed: unitJson.passed || 0,
      failed: unitJson.failed || 0,
      passRate: `${unitJson.passRate ?? 0}%`,
      cases: unitJson.cases || [],
    });
  }

  const valJson = readJsonSafe(path.join(artifactsDir, 'validation', 'results.json'));
  if (valJson) {
    suites.push({
      name: 'Validation Tests',
      total: valJson.total || 0,
      passed: valJson.passed || 0,
      failed: valJson.failed || 0,
      passRate: `${valJson.passRate ?? 0}%`,
      cases: valJson.cases || [],
    });
  }

  const selJson = readJsonSafe(
    path.join(repoRoot, 'Test Results', 'JSON', 'execution-results.json'),
  );
  if (selJson) {
    suites.push({
      name: 'Selenium — Website E2E Tests',
      total: selJson.metrics?.total || 0,
      passed: selJson.metrics?.passed || 0,
      failed: selJson.metrics?.failed || 0,
      passRate: `${selJson.metrics?.passRate ?? 0}%`,
      cases: selJson.cases || [],
    });
  }

  const appJson = readJsonSafe(
    path.join(repoRoot, 'appium-automation', 'Test Results', 'JSON', 'execution-results.json'),
  ) || readJsonSafe(path.join(artifactsDir, 'appium-android-apk', 'results.json'));
  if (appJson) {
    const total = appJson.metrics?.total ?? appJson.total ?? 0;
    const passed = appJson.metrics?.passed ?? appJson.passed ?? 0;
    const failed = appJson.metrics?.failed ?? appJson.failed ?? 0;
    const rate = appJson.metrics?.passRate ?? appJson.passRate ?? 0;
    suites.push({
      name: 'Appium — Android E2E Tests',
      total,
      passed,
      failed,
      passRate: `${rate}%`,
      cases: appJson.cases || [],
    });
  }

  const loadJson = readJsonSafe(path.join(artifactsDir, 'load-performance', 'results.json'));
  if (loadJson) {
    loadMetrics = loadJson.loadMetrics || null;
    suites.push({
      name: 'Load Testing — Performance (100 VUs)',
      total: loadJson.total || 0,
      passed: loadJson.passed || 0,
      failed: loadJson.failed || 0,
      passRate: `${loadJson.passRate ?? 0}%`,
      cases: loadJson.cases || [],
    });
  }

  const vulnJson = readJsonSafe(path.join(artifactsDir, 'vulnerability', 'results.json'));
  if (vulnJson) {
    suites.push({
      name: 'Vulnerability Tests — Security & SAST',
      total: vulnJson.total || 0,
      passed: vulnJson.passed || 0,
      failed: vulnJson.failed || 0,
      passRate: `${vulnJson.passRate ?? 0}%`,
      cases: vulnJson.cases || [],
    });
  }

  const totals = suites.reduce(
    (acc, s) => ({
      total: acc.total + s.total,
      passed: acc.passed + s.passed,
      failed: acc.failed + s.failed,
    }),
    { total: 0, passed: 0, failed: 0 },
  );
  const overallRate =
    totals.total > 0 ? ((totals.passed / totals.total) * 100).toFixed(2) : '0.00';

  const wb = new ExcelJS.Workbook();
  const sumSheet = wb.addWorksheet('Master Summary');
  sumSheet.columns = [
    { header: 'Suite', key: 'name', width: 34 },
    { header: 'Total', key: 'total', width: 14 },
    { header: 'Passed', key: 'passed', width: 12 },
    { header: 'Failed', key: 'failed', width: 12 },
    { header: 'Pass Rate', key: 'passRate', width: 14 },
  ];
  sumSheet.addRows(suites);
  sumSheet.addRow({
    name: 'TOTAL',
    total: totals.total,
    passed: totals.passed,
    failed: totals.failed,
    passRate: `${overallRate}%`,
  });

  for (const s of suites) {
    const ws = wb.addWorksheet(s.name.replace(/[^a-zA-Z0-9 -]/g, '').slice(0, 31));
    ws.columns = [
      { header: 'Test ID', key: 'id', width: 26 },
      { header: 'Test Name', key: 'name', width: 44 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Details', key: 'details', width: 48 },
    ];
    ws.addRows(
      (s.cases || []).slice(0, 600).map((c) => ({
        id: c.id,
        name: c.name || c.testName,
        status: c.status,
        details: c.details || c.actualResult || '',
      })),
    );
  }
  await wb.xlsx.writeFile(path.join(latestDir, 'SafeRoute_Master_QA_Report.xlsx'));

  const buildNumber = process.env.GITHUB_RUN_NUMBER || '1';
  const timestamp = new Date().toISOString();

  const loadSectionHtml = loadMetrics
    ? `<h2>Baseline Load Test (${loadMetrics.vus} Virtual Users)</h2>
       <ul>
         <li><strong>RPS:</strong> ${loadMetrics.rps} req/sec</li>
         <li><strong>Average / Min / Max:</strong> ${loadMetrics.avgMs} ms / ${loadMetrics.minMs} ms / ${loadMetrics.maxMs} ms</li>
         <li><strong>Error Rate:</strong> ${loadMetrics.errorRate}%</li>
       </ul>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SafeRoute Master QA Automation &amp; Deployment Summary</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 28px; background: #0f172a; color: #f8fafc; }
    .wrap { max-width: 1100px; margin: 0 auto; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 12px; overflow: hidden; margin-top: 16px; }
    th, td { padding: 12px 14px; border-bottom: 1px solid #334155; text-align: left; font-size: 14px; }
    th { background: #090e1a; color: #94a3b8; }
    a { color: #34d399; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Master QA Automation &amp; Deployment Summary (Build #${buildNumber})</h1>
    <p>Generated: ${timestamp} | <a href="./SafeRoute_Master_QA_Report.xlsx">Download Master Excel (.xlsx)</a> | <a href="../../">Open Live SafeRoute App</a></p>
    <table>
      <thead><tr><th>Suite</th><th>Total</th><th>Passed</th><th>Failed</th><th>Pass Rate</th></tr></thead>
      <tbody>
        ${suites
          .map(
            (s) =>
              `<tr><td>${s.name}</td><td>${s.total}</td><td style="color:#34d399">${s.passed}</td><td style="color:#f87171">${s.failed}</td><td><strong>${s.passRate}</strong></td></tr>`,
          )
          .join('')}
      </tbody>
    </table>
    ${loadSectionHtml}
  </div>
</body>
</html>`;

  fs.writeFileSync(path.join(latestDir, 'execution-report.html'), html, 'utf8');
  fs.writeFileSync(path.join(outRoot, 'index.html'), html, 'utf8');

  const loadMd = loadMetrics
    ? `
## Baseline Load Test (${loadMetrics.vus} Virtual Users)

- **RPS**: ${loadMetrics.rps} req/sec
- **Average / Min / Max**: ${loadMetrics.avgMs} ms / ${loadMetrics.minMs} ms / ${loadMetrics.maxMs} ms
- **Error Rate**: ${loadMetrics.errorRate}%
`
    : '';

  const md = `# Master QA Automation & Deployment Summary (Build #${buildNumber})

| Suite | Total | Passed | Failed | Pass Rate |
| --- | ---: | ---: | ---: | ---: |
${suites
  .map((s) => `| ${s.name} | ${s.total} | ${s.passed} | ${s.failed} | ${s.passRate} |`)
  .join('\n')}
${loadMd}`;

  fs.writeFileSync(path.join(latestDir, 'summary.md'), md, 'utf8');
  console.log(`Master report compiled: ${totals.passed}/${totals.total} passed (${overallRate}%).`);
}

compile().catch((err) => {
  console.error(err);
  process.exit(1);
});
