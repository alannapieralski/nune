import type { BrowserContext, Request } from 'playwright-core';
import { hostOf, isAnalyticsHost, isLocalHost } from '../core/guard.js';

const READ_ONLY_METHODS = ['GET', 'HEAD', 'OPTIONS'];

const isPageNavigation = (request: Request) => request.isNavigationRequest() && !request.frame().parentFrame();

function isRefused(request: Request): boolean {
  const host = hostOf(request.url());
  if (isAnalyticsHost(host)) return true;
  if (isLocalHost(host)) return false;
  return isPageNavigation(request) || !READ_ONLY_METHODS.includes(request.method());
}

/** Blocks analytics, and stops a page from leaving the local site or sending data to another host. */
export async function guardRequests(context: BrowserContext): Promise<void> {
  await context.route('**/*', (route) =>
    (isRefused(route.request()) ? route.abort('blockedbyclient') : route.continue()));
}
