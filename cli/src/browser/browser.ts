import { existsSync } from 'node:fs';
import { chromium, type Browser } from 'playwright-core';
import type { ProjectConfig } from '../core/config.js';

export async function launchBrowser(config: ProjectConfig): Promise<Browser> {
  const exe = process.env.NUNE_CHROME_PATH || config.browserPath;
  if (exe) return chromium.launch({ executablePath: exe });
  let own = '';
  try { own = chromium.executablePath(); } catch { /* not installed */ }
  if (own && existsSync(own)) return chromium.launch();
  return chromium.launch({ channel: 'chrome' });
}
