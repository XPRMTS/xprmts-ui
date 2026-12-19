import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

export function openBrowser() {
  const executablePath =
    process.env.CHROME_PATH ||
    [
      '/usr/bin/google-chrome',
      '/usr/bin/chromium',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ].find((p) => existsSync(p));
  return chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
}
