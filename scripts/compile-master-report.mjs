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

  if (fs.existsSync(artifactsDir)) {
    for (const entry of fs.readdirSync(artifactsDir)) {
      const resJson = readJsonSafe(path.join(artifactsDir, entry, 'results.json'));
      if (resJson) {
        suites.push({
          name: resJson.suite || entry,
          total: resJson.total || 0,
          passed: resJson.passed || 0,
          failed: resJson.failed || 0,
          passRate: resJson.passRate ?? 0,
          cases: resJson.cases || [],
        });
      }
    }
  }

  // Include Selenium & Appium JSON outputs if present
  const selJson = readJsonSafe(path.join(repoRoot, 'Test Results', 'JSON', 'execution-results.json'));
  if (selJson) {
    suites.push({
      name: 'selenium-web',
      total: selJson.metrics?.total || 0,
      passed: selJson.metrics?.passed || 0,
      failed: selJson.metrics?.failed || 0,
      passRate: selJson.metrics?.passRate ?? 0,
      cases: selJson.cases || [],
    });
  }

  const appJson = readJsonSafe(path.join(repoRoot, 'appium-automation', 'Test Results', 'JSON', 'execution-results.json'));
  if (appJson) {
    suites.push({
      name: 'appium-android',
      total: appJson.metrics?.total || 0,
      passed: appJson.metrics?.passed || 0,
      failed: appJson.metrics?.failed || 0,
      passRate: appJson.metrics?.passRate ?? 0,
      cases: appJson.cases || [],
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
  const overallRate = totals.total > 0 ? ((totals.passed / totals.total) * 100).toFixed(2) : '0.00';

  // Build Master Excel Workbook
  const wb = new ExcelJS.Workbook();
  const sumSheet = wb.addWorksheet('Master Summary');
  sumSheet.columns = [
    { header: 'Suite', key: 'name', width: 26 },
    { header: 'Total Cases', key: 'total', width: 14 },
    { header: 'Passed', key: 'passed', width: 12 },
    { header: 'Failed', key: 'failed', width: 12 },
    { header: 'Pass Rate (%)', key: 'passRate', width: 16 },
  ];
  sumSheet.addRows(suites);
  sumSheet.addRow({
    name: 'TOTAL',
    total: totals.total,
    passed: totals.passed,
    failed: totals.failed,
    passRate: Number(overallRate),
  });

  for (const s of suites) {
    const ws = wb.addWorksheet(s.name.slice(0, 31));
    ws.columns = [
      { header: 'Test ID', key: 'id', width: 28 },
      { header: 'Test Name', key: 'name', width: 44 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Details', key: 'details', width: 46 },
    ];
    ws.addRows(
      (s.cases || []).map((c) => ({
        id: c.id,
        name: c.name || c.testName,
        status: c.status,
        details: c.details || c.actualResult || '',
      })),
    );
  }

  await wb.xlsx.writeFile(path.join(latestDir, 'SafeRoute_Master_QA_Report.xlsx'));

  const timestamp = new Date().toISOString();
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SafeRoute Master QA &amp; CI Dashboard</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 28px; background: #0f172a; color: #f8fafc; }
    .wrap { max-width: 1100px; margin: 0 auto; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; margin: 18px 0; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 16px; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 14px; overflow: hidden; }
    th, td { padding: 12px 14px; border-bottom: 1px solid #334155; text-align: left; font-size: 14px; }
    th { background: #090e1a; color: #94a3b8; }
    a { color: #34d399; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>SafeRoute Master QA &amp; Security Report</h1>
    <p>Generated: ${timestamp} | <a href="./SafeRoute_Master_QA_Report.xlsx">Download Master Excel (.xlsx)</a> | <a href="../../">Open Live SafeRoute App</a></p>
    <div class="cards">
      <div class="card"><div>Total Test Cases</div><h2>${totals.total}</h2></div>
      <div class="card"><div>Passed</div><h2 style="color:#34d399">${totals.passed}</h2></div>
      <div class="card"><div>Failed</div><h2 style="color:#f87171">${totals.failed}</h2></div>
      <div class="card"><div>Overall Pass Rate</div><h2>${overallRate}%</h2></div>
    </div>
    <table>
      <thead><tr><th>Test Suite</th><th>Total</th><th>Passed</th><th>Failed</th><th>Pass Rate</th></tr></thead>
      <tbody>
        ${suites.map((s) => `<tr><td>${s.name}</td><td>${s.total}</td><td style="color:#34d399">${s.passed}</td><td style="color:#f87171">${s.failed}</td><td><strong>${s.passRate}%</strong></td></tr>`).join('')}
      </tbody>
    </table>
  </div>
</body>
</html>`;

  fs.writeFileSync(path.join(latestDir, 'execution-report.html'), html, 'utf8');
  fs.writeFileSync(path.join(outRoot, 'index.html'), html, 'utf8');

  const md = `# SafeRoute Master CI/CD QA Summary

- **Execution Time**: ${timestamp}
- **Total Test Cases Executed**: ${totals.total}
- **Passed**: ${totals.passed} | **Failed**: ${totals.failed} | **Pass Rate**: ${overallRate}%

| Suite | Total | Passed | Failed | Pass Rate |
| --- | ---: | ---: | ---: | ---: |
${suites.map((s) => `| ${s.name} | ${s.total} | ${s.passed} | ${s.failed} | ${s.passRate}% |`).join('\n')}
`;
  fs.writeFileSync(path.join(latestDir, 'summary.md'), md, 'utf8');
  console.log(`Master report compiled: ${totals.passed}/${totals.total} passed (${overallRate}%).`);
}

compile().catch((err) => {
  console.error(err);
  process.exit(1);
});
