import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');

export const APPIUM_CONFIG = {
  hostname: process.env.APPIUM_HOST || '127.0.0.1',
  port: Number(process.env.APPIUM_PORT || 4723),
  path: '/',
  capabilities: {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
    'appium:udid': process.env.ANDROID_UDID || undefined,
    'appium:app':
      process.env.APK_PATH ||
      path.join(repoRoot, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
    'appium:appPackage': 'com.saferoute.app',
    'appium:appActivity': '.MainActivity',
    'appium:autoGrantPermissions': true,
    'appium:noReset': false,
    'appium:newCommandTimeout': 180,
    'appium:chromedriverAutodownload': true,
  },
  resultsRoot: process.env.APPIUM_RESULTS_DIR || path.resolve(__dirname, '..', 'Test Results'),
  retries: Number(process.env.APPIUM_RETRIES || 1),
};
