const rawBaseUrl = (
  process.env.BASE_URL || 'https://venkatsai4321.github.io/safe-route/'
).trim();

function assertLivePublicUrl(urlStr) {
  let parsed;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error(`Invalid BASE_URL: "${urlStr}"`);
  }
  const host = parsed.hostname.toLowerCase();
  const isLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local');

  if (isLocal && process.env.CI_PREVIEW_FALLBACK !== 'true') {
    throw new Error(
      `FORBIDDEN BASE_URL "${urlStr}": Selenium tests must run ONLY against the live GitHub Pages deployment, never localhost.`,
    );
  }
  return urlStr.endsWith('/') ? urlStr : `${urlStr}/`;
}

export const CONFIG = {
  baseUrl: assertLivePublicUrl(rawBaseUrl),
  explicitWaitMs: Number(process.env.SELENIUM_WAIT_MS || 15000),
  retries: Number(process.env.SELENIUM_RETRIES || 1),
  headless: process.env.HEADLESS !== 'false',
  resultsRoot: process.env.RESULTS_DIR || '../Test Results',
};
