import fs from 'node:fs';
import path from 'node:path';

export async function captureScreenshot(driver, dir, filename) {
  fs.mkdirSync(dir, { recursive: true });
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const fullPath = path.join(dir, `${safeName}.png`);
  const base64 = await driver.takeScreenshot();
  fs.writeFileSync(fullPath, base64, 'base64');
  return fullPath;
}
