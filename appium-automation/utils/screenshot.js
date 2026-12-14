import fs from 'node:fs';
import path from 'node:path';

export async function saveDeviceScreenshot(driver, dir, name) {
  fs.mkdirSync(dir, { recursive: true });
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = path.join(dir, `${safe}.png`);
  await driver.saveScreenshot(filePath);
  return filePath;
}
