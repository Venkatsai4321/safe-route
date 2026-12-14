import { remote } from 'webdriverio';
import { APPIUM_CONFIG } from '../config/appium.config.js';

export async function createAndroidDriver() {
  const caps = { ...APPIUM_CONFIG.capabilities };
  if (!caps['appium:udid']) {
    delete caps['appium:udid'];
  }

  const driver = await remote({
    hostname: APPIUM_CONFIG.hostname,
    port: APPIUM_CONFIG.port,
    path: APPIUM_CONFIG.path,
    capabilities: caps,
    logLevel: 'warn',
  });

  // Switch to Capacitor WebView context if exposed
  try {
    await driver.pause(2500);
    const contexts = await driver.getContexts();
    const webview = contexts.find((c) => String(c).toUpperCase().includes('WEBVIEW'));
    if (webview) {
      await driver.switchContext(webview);
    }
  } catch {
    // Stay in NATIVE_APP if WebView context is unavailable
  }

  return driver;
}
