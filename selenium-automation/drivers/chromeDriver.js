import fs from 'node:fs';
import { Builder } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';
import { CONFIG } from '../config/env.js';

export async function createChromeDriver() {
  const options = new chrome.Options();
  if (CONFIG.headless) {
    options.addArguments('--headless=new');
  }
  options.addArguments(
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--disable-search-engine-choice-screen',
    '--window-size=1440,900',
  );

  const chromeBin = process.env.CHROME_BIN || process.env.CHROME_PATH;
  if (chromeBin && fs.existsSync(chromeBin)) {
    options.setChromeBinaryPath(chromeBin);
  }

  options.set('goog:loggingPrefs', { browser: 'WARNING' });

  const builder = new Builder().forBrowser('chrome').setChromeOptions(options);

  const driverBin = process.env.CHROMEDRIVER_BIN || process.env.CHROMEDRIVER_PATH;
  if (driverBin && fs.existsSync(driverBin)) {
    builder.setChromeService(new chrome.ServiceBuilder(driverBin));
  }

  return builder.build();
}
