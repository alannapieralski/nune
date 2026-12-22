import { existsSync } from 'node:fs';
import { chromium, type Browser } from 'playwright-core';
import type { ProjectConfig } from '../../../parent/core/project/config_types.js';

function hasBundledChromium(): boolean {
  try {
    return existsSync(chromium.executablePath());
  } catch {
    return false;
  }
}

/** Starts the configured browser, else Playwright's own Chromium, else the installed Chrome. */
function launchBrowser(config: ProjectConfig): Promise<Browser> {
  const executablePath = process.env.NUNE_CHROME_PATH || config.browserPath;

  if (executablePath) {
    return chromium.launch({
      executablePath,
    });
  }

  if (hasBundledChromium()) {
    return chromium.launch();
  }

  return chromium.launch({
    channel: 'chrome',
  });
}

export {
  launchBrowser,
};
