import type { BrowserContext, Request, Route } from 'playwright-core';
import { hostOf, isAnalyticsHost, isLocalHost } from '../../../canon/core/guard.js';

const READ_ONLY_METHODS = ['GET', 'HEAD', 'OPTIONS'];
const EVERY_REQUEST = '**/*';

function isPageNavigation(request: Request): boolean {
  return request.isNavigationRequest() && !request.frame().parentFrame();
}

function isRefused(request: Request): boolean {
  const host = hostOf(request.url());

  if (isAnalyticsHost(host)) {
    return true;
  }

  if (isLocalHost(host)) {
    return false;
  }

  return isPageNavigation(request) || !READ_ONLY_METHODS.includes(request.method());
}

function allowOrBlock(route: Route): Promise<void> {
  if (isRefused(route.request())) {
    return route.abort('blockedbyclient');
  }

  return route.continue();
}

function isRefusedSocket(url: URL): boolean {
  const host = hostOf(url.href);

  return isAnalyticsHost(host) || !isLocalHost(host);
}

/** Leaves registration pending: a worker would hide its requests from the guard. */
function stubServiceWorkers(): void {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register = () => new Promise(() => {});
  }
}

/** Blocks analytics, and stops a page from leaving the local site or sending data to another host. */
async function guardRequests(context: BrowserContext): Promise<void> {
  await context.addInitScript(stubServiceWorkers);
  await context.route(EVERY_REQUEST, allowOrBlock);
  await context.routeWebSocket(isRefusedSocket, (socket) => socket.close());
}

export {
  guardRequests,
};
