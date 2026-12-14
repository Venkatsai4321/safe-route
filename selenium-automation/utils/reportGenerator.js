import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';

export async function generateSeleniumReports(resultsRoot, summaryPayload) {
  const excelDir = path.join(resultsRoot, 'Excel');
  const htmlDir = path.join(resultsRoot, 'HTML');
  const jsonDir = path.join(resultsRoot, 'JSON');
  const summaryDir = path.join(resultsRoot, 'Summary');

  fs.mkdirSync(excelDir, { recursive: true });
  fs.mkdirSync(htmlDir, { recursive: true });
  fs.mkdirSync(jsonDir, { recursive: true });
  fs.mkdirSync(summaryDir, { recursive: true });

  const { cases, metrics, baseUrl, durationMs, timestamp } = summaryPayload;
  const passed = cases.filter((c) => c.status === 'PASS');
  const failed = cases.filter((c) => c.status === 'FAIL');
  const skipped = cases.filter((c) => c.status === 'SKIPPED');

  const caseCols = [
    { header: 'Test ID', key: 'id', width: 24 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Test Name', key: 'testName', width: 40 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Execution Time', key: 'executionTime', width: 16 },
    { header: 'Priority', key: 'priority', width: 14 },
    { header: 'Actual Result', key: 'actualResult', width: 44 },
  ];

  const toRow = (c) => ({
    id: c.id,
    module: c.module,
    testName: c.testName,
    status: c.status,
    executionTime: `${c.executionTimeMs} ms`,
    priority: c.priority,
    actualResult: c.actualResult,
  });

  // 1. Automation_Test_Report.xlsx (6 sheets)
  const mainWb = new ExcelJS.Workbook();
  const s1 = mainWb.addWorksheet('Executed Test Cases');
  s1.columns = caseCols;
  s1.addRows(cases.map(toRow));

  const s2 = mainWb.addWorksheet('Passed Tests');
  s2.columns = caseCols;
  s2.addRows(passed.map(toRow));

  const s3 = mainWb.addWorksheet('Failed Tests');
  s3.columns = caseCols;
  s3.addRows(failed.map(toRow));

  const s4 = mainWb.addWorksheet('Skipped Tests');
  s4.columns = caseCols;
  s4.addRows(skipped.map(toRow));

  const s5 = mainWb.addWorksheet('Execution Metrics');
  s5.columns = [
    { header: 'Metric', key: 'metric', width: 28 },
    { header: 'Value', key: 'value', width: 34 },
  ];
  s5.addRows([
    { metric: 'Live BASE_URL', value: baseUrl },
    { metric: 'Execution Date', value: timestamp },
    { metric: 'Total Test Cases', value: metrics.total },
    { metric: 'Passed', value: metrics.passed },
    { metric: 'Failed', value: metrics.failed },
    { metric: 'Skipped', value: metrics.skipped },
    { metric: 'Pass Percentage', value: `${metrics.passRate}%` },
    { metric: 'Total Duration', value: `${(durationMs / 1000).toFixed(2)} s` },
  ]);

  const s6 = mainWb.addWorksheet('Defect Summary');
  s6.columns = [
    { header: 'Test ID', key: 'id', width: 24 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Priority', key: 'priority', width: 14 },
    { header: 'Failure Reason', key: 'reason', width: 52 },
  ];
  s6.addRows(
    failed.map((f) => ({
      id: f.id,
      module: f.module,
      priority: f.priority,
      reason: f.actualResult,
    })),
  );
  await mainWb.xlsx.writeFile(path.join(excelDir, 'Automation_Test_Report.xlsx'));

  // Individual workbooks
  const writeSingle = async (filename, sheetName, rows) => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(sheetName);
    ws.columns = caseCols;
    ws.addRows(rows.map(toRow));
    await wb.xlsx.writeFile(path.join(excelDir, filename));
  };
  await writeSingle('Passed_Test_Cases.xlsx', 'Passed Tests', passed);
  await writeSingle('Failed_Test_Cases.xlsx', 'Failed Tests', failed);

  const sumWb = new ExcelJS.Workbook();
  const sumWs = sumWb.addWorksheet('Summary Report');
  sumWs.columns = s5.columns;
  sumWs.addRows([
    { metric: 'Live BASE_URL', value: baseUrl },
    { metric: 'Total', value: metrics.total },
    { metric: 'Passed', value: metrics.passed },
    { metric: 'Failed', value: metrics.failed },
    { metric: 'Pass Rate', value: `${metrics.passRate}%` },
  ]);
  await sumWb.xlsx.writeFile(path.join(excelDir, 'Summary_Report.xlsx'));

  // 2. JSON Results
  fs.writeFileSync(
    path.join(jsonDir, 'execution-results.json'),
    JSON.stringify(summaryPayload, null, 2),
    'utf8',
  );

  // 3. HTML Execution & Dashboard Reports
  const htmlContent = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SafeRoute Selenium Live E2E Report</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; background: #f8fafc; color: #0f172a; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin: 16px 0; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; }
    table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; text-align: left; }
    th { background: #0f172a; color: #fff; }
    .PASS { color: #059669; font-weight: 700; }
    .FAIL { color: #dc2626; font-weight: 700; }
  </style>
</head>
<body>
  <h1>SafeRoute Live GitHub Pages Selenium E2E Report</h1>
  <p><strong>Target URL:</strong> ${baseUrl} | <strong>Executed:</strong> ${timestamp} | <strong>Duration:</strong> ${(durationMs / 1000).toFixed(2)}s</p>
  <div class="cards">
    <div class="card"><div>Total Cases</div><h2>${metrics.total}</h2></div>
    <div class="card"><div>Passed</div><h2 style="color:#059669">${metrics.passed}</h2></div>
    <div class="card"><div>Failed</div><h2 style="color:#dc2626">${metrics.failed}</h2></div>
    <div class="card"><div>Pass Rate</div><h2>${metrics.passRate}%</h2></div>
  </div>
  <table>
    <thead><tr><th>ID</th><th>Module</th><th>Test Name</th><th>Priority</th><th>Status</th><th>Time</th><th>Details</th></tr></thead>
    <tbody>
      ${cases
        .slice(0, 120)
        .map(
          (c) =>
            `<tr><td>${c.id}</td><td>${c.module}</td><td>${c.testName}</td><td>${c.priority}</td><td class="${c.status}">${c.status}</td><td>${c.executionTimeMs}ms</td><td>${c.actualResult}</td></tr>`,
        )
        .join('')}
    </tbody>
  </table>
</body>
</html>`;
  fs.writeFileSync(path.join(htmlDir, 'execution-report.html'), htmlContent, 'utf8');
  fs.writeFileSync(path.join(htmlDir, 'dashboard.html'), htmlContent, 'utf8');

  // 4. Markdown Summary
  const md = `# Live GitHub Pages E2E Execution Summary

- **Deployment URL**: ${baseUrl}
- **Execution Date**: ${timestamp}
- **Total Test Cases**: ${metrics.total}
- **Passed**: ${metrics.passed}
- **Failed**: ${metrics.failed}
- **Skipped**: ${metrics.skipped}
- **Pass Percentage**: ${metrics.passRate}%
- **Execution Duration**: ${(durationMs / 1000).toFixed(2)}s
`;
  fs.writeFileSync(path.join(summaryDir, 'summary.md'), md, 'utf8');
}
