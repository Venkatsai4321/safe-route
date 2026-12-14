import { until } from 'selenium-webdriver';
import { CONFIG } from '../config/env.js';

export async function waitVisible(driver, locator, timeout = CONFIG.explicitWaitMs) {
  const el = await driver.wait(until.elementLocated(locator), timeout);
  await driver.wait(until.elementIsVisible(el), timeout);
  return el;
}

export async function withRetry(fn, retries = CONFIG.retries) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}
