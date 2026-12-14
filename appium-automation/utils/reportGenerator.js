import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';

export async function generateAndroidReports(resultsRoot, payload) {
  const excelDir = path.join(resultsRoot, 'Excel');
  const htmlDir = path.join(resultsRoot, 'HTML');
  const jsonDir = path.join(resultsRoot, 'JSON');
  const summaryDir = path.join(resultsRoot, 'Summary');

  fs.mkdirSync(excelDir, { recursive: true });
  fs.mkdirSync(htmlDir, { recursive: true });
  fs.mkdirSync(jsonDir, { recursive: true });
  fs.mkdirSync(summaryDir, { recursive: true });

  const { cases, metrics, deviceInfo, durationMs, timestamp, buildMeta } = payload;
  const passed = cases.filter((c) => c.status === 'PASS');
  const failed = cases.filter((c) => c.status === 'FAIL');
  const skipped = cases.filter((c) => c.status === 'SKIPPED');

  const cols = [
    { header: 'Test ID', key: 'id', width: 24 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Test Name', key: 'testName', width: 40 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Execution Time', key: 'executionTime', width: 16 },
    { header: 'Actual Result', key: 'actualResult', width: 44 },
  ];

  const mapRow = (c) => ({
    id: c.id,
    module: c.module,
    testName: c.testName,
    priority: c.priority,
    status: c.status,
    executionTime: `${c.executionTimeMs} ms`,
    actualResult: c.actualResult,
  });

  // 1. Automation_Test_Report.xlsx (7 sheets)
  const wb = new ExcelJS.Workbook();
  const s1 = wb.addWorksheet('Executed Test Cases');
  s1.columns = cols;
  s1.addRows(cases.map(mapRow));

  const s2 = wb.addWorksheet('Passed Tests');
  s2.columns = cols;
  s2.addRows(passed.map(mapRow));

  const s3 = wb.addWorksheet('Failed Tests');
  s3.columns = cols;
  s3.addRows(failed.map(mapRow));

  const s4 = wb.addWorksheet('Skipped Tests');
  s4.columns = cols;
  s4.addRows(skipped.map(mapRow));

  const s5 = wb.addWorksheet('Execution Metrics');
  s5.columns = [
    { header: 'Metric', key: 'metric', width: 28 },
    { header: 'Value', key: 'value', width: 34 },
  ];
  s5.addRows([
    { metric: 'App Package', value: 'com.saferoute.app' },
    { metric: 'Device / Android Version', value: `${deviceInfo.name} (${deviceInfo.platformVersion})` },
    { metric: 'Total Test Cases', value: metrics.total },
    { metric: 'Passed', value: metrics.passed },
    { metric: 'Failed', value: metrics.failed },
    { metric: 'Skipped', value: metrics.skipped },
    { metric: 'Pass Percentage', value: `${metrics.passRate}%` },
    { metric: 'Duration', value: `${(durationMs / 1000).toFixed(2)}s` },
  ]);

  const s6 = wb.addWorksheet('Defect Summary');
  s6.columns = [
    { header: 'Test ID', key: 'id', width: 24 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Failure Reason', key: 'reason', width: 52 },
  ];
  s6.addRows(failed.map((f) => ({ id: f.id, module: f.module, reason: f.actualResult })));

  const s7 = wb.addWorksheet('Pass Rate Summary');
  s7.columns = [
    { header: 'Category', key: 'module', width: 26 },
    { header: 'Total', key: 'total', width: 12 },
    { header: 'Passed', key: 'passed', width: 12 },
    { header: 'Failed', key: 'failed', width: 12 },
    { header: 'Pass Rate', key: 'rate', width: 14 },
  ];
  const modules = Array.from(new Set(cases.map((c) => c.module)));
  s7.addRows(
    modules.map((m) => {
      const mCases = cases.filter((c) => c.module === m);
      const mPass = mCases.filter((c) => c.status === 'PASS').length;
      return {
        module: m,
        total: mCases.length,
        passed: mPass,
        failed: mCases.length - mPass,
        rate: `${((mPass / mCases.length) * 100).toFixed(1)}%`,
      };
    }),
  );

  await wb.xlsx.writeFile(path.join(excelDir, 'Automation_Test_Report.xlsx'));

  const writeSheet = async (file, name, rows) => {
    const w = new ExcelJS.Workbook();
    const ws = w.addWorksheet(name);
    ws.columns = cols;
    ws.addRows(rows.map(mapRow));
    await w.xlsx.writeFile(path.join(excelDir, file));
  };
  await writeSheet('Passed_Test_Cases.xlsx', 'Passed Tests', passed);
  await writeSheet('Failed_Test_Cases.xlsx', 'Failed Tests', failed);

  const sumWb = new ExcelJS.Workbook();
  const sumWs = sumWb.addWorksheet('Execution Summary');
  sumWs.columns = s5.columns;
  sumWs.addRows([
    { metric: 'Build Number', value: buildMeta.buildNumber },
    { metric: 'Commit', value: buildMeta.commit },
    { metric: 'Total', value: metrics.total },
    { metric: 'Passed', value: metrics.passed },
    { metric: 'Failed', value: metrics.failed },
    { metric: 'Pass Rate', value: `${metrics.passRate}%` },
  ]);
  await sumWb.xlsx.writeFile(path.join(excelDir, 'Execution_Summary.xlsx'));

  // 2. JSON
  fs.writeFileSync(
    path.join(jsonDir, 'execution-results.json'),
    JSON.stringify(payload, null, 2),
    'utf8',
  );

  // 3. HTML Reports
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SafeRoute Android Appium E2E Report</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; background: #f8fafc; color: #0f172a; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin: 16px 0; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; }
    table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; }
    th, td { padding: 9px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; text-align: left; }
    th { background: #0f172a; color: #fff; }
    .PASS { color: #059669; font-weight: 700; }
    .FAIL { color: #dc2626; font-weight: 700; }
  </style>
</head>
<body>
  <h1>Android Appium E2E Execution Report — SafeRoute</h1>
  <p><strong>Build:</strong> #${buildMeta.buildNumber} | <strong>Commit:</strong> ${buildMeta.commit} | <strong>Device:</strong> ${deviceInfo.name} (Android ${deviceInfo.platformVersion}) | <strong>Date:</strong> ${timestamp}</p>
  <div class="cards">
    <div class="card"><div>Total</div><h2>${metrics.total}</h2></div>
    <div class="card"><div>Passed</div><h2 style="color:#059669">${metrics.passed}</h2></div>
    <div class="card"><div>Failed</div><h2 style="color:#dc2626">${metrics.failed}</h2></div>
    <div class="card"><div>Pass Rate</div><h2>${metrics.passRate}%</h2></div>
  </div>
  <table>
    <thead><tr><th>ID</th><th>Module</th><th>Test Name</th><th>Priority</th><th>Status</th><th>Time</th><th>Actual Result</th></tr></thead>
    <tbody>
      ${cases
        .slice(0, 140)
        .map(
          (c) =>
            `<tr><td>${c.id}</td><td>${c.module}</td><td>${c.testName}</td><td>${c.priority}</td><td class="${c.status}">${c.status}</td><td>${c.executionTimeMs}ms</td><td>${c.actualResult}</td></tr>`,
        )
        .join('')}
    </tbody>
  </table>
</body>
</html>`;
  fs.writeFileSync(path.join(htmlDir, 'execution-report.html'), html, 'utf8');
  fs.writeFileSync(path.join(htmlDir, 'dashboard.html'), html, 'utf8');
  fs.writeFileSync(path.join(htmlDir, 'trends.html'), html, 'utf8');

  // 4. Markdown Summary
  const md = `# Android Appium E2E Execution Summary

- **Build Number**: ${buildMeta.buildNumber}
- **Execution Date**: ${timestamp}
- **Git Commit**: ${buildMeta.commit}
- **Branch**: ${buildMeta.branch}
- **Device**: ${deviceInfo.name} (Android ${deviceInfo.platformVersion})
- **Total Test Cases**: ${metrics.total}
- **Passed**: ${metrics.passed}
- **Failed**: ${metrics.failed}
- **Skipped**: ${metrics.skipped}
- **Pass Percentage**: ${metrics.passRate}%
- **Execution Duration**: ${(durationMs / 1000).toFixed(2)}s
`;
  fs.writeFileSync(path.join(summaryDir, 'summary.md'), md, 'utf8');
}
