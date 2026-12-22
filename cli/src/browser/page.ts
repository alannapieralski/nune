import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import type { Browser, BrowserContext, Page } from 'playwright-core';
import { launchBrowser } from './browser.js';
import { loginLink } from '../backends/drupal/drupal.js';
import { readFixtures } from '../backends/drupal/fixtures.js';
import { runSteps, type Step, type StepOutcome } from './steps.js';
import { ConfigError, type ProjectConfig } from '../core/config.js';
import { GuardrailError, hostOf, isAnalyticsHost, isLocalHost, isLocalUrl } from '../core/guard.js';

export class UnreachableError extends Error {}

export interface AxeViolation { id: string; impact: string; count: number; help: string; targets: string[] }
export interface WidthResult {
  width: number; ok: boolean; status: number | null; screenshot: string;
  consoleErrors: string[]; pageErrors: string[]; failedRequests: string[];
  axe: AxeViolation[]; axeKnown?: number; ignored?: number; overflowX: boolean; flaky?: boolean; steps?: StepOutcome;
  changedRatio?: number; diffImage?: string; changed?: boolean; baseline?: string; error?: string;
}

export interface PageOptions {
  full: boolean; widths?: number[]; baseline: boolean; compare: boolean;
  steps?: { name: string; list: Step[] }; as?: string; repoRoot: string; mask?: string[]; tolerance?: number;
}

const lim = (a: string[], n = 5) => a.slice(0, n).map((s) => s.slice(0, 200));

export function resolveTarget(config: ProjectConfig, target: string, runDir: string): { url: string; label: string } {
  const pages = config.pages ?? {};
  let url: string;
  let label = target;
  if (Object.prototype.hasOwnProperty.call(pages, target)) {
    url = joinBase(config, pages[target]);
  } else if (/^https?:\/\//i.test(target)) {
    url = target;
    label = 'url';
  } else if (target.startsWith('@')) {
    const fixture = readFixtures(runDir).find((f) => f.name === target.slice(1));
    if (!fixture?.url) throw new ConfigError(`No fixture page "${target}". Run \`nune seed\` first.`);
    url = joinBase(config, fixture.url);
  } else if (target.startsWith('/')) {
    url = joinBase(config, target);
  } else {
    throw new ConfigError(`Unknown page "${target}". Known pages: ${Object.keys(pages).join(', ') || 'none'}. Use a path starting with / or a full URL.`);
  }
  if (!isLocalUrl(url)) {
    throw new GuardrailError(`Refused: ${hostOf(url) ?? url} is not a local host. nune only drives localhost, 127.0.0.1, ::1, *.localhost, *.ddev.site and *.test.`);
  }
  return { url, label };
}

function joinBase(config: ProjectConfig, p: string): string {
  if (/^https?:\/\//i.test(p)) return p;
  if (!config.baseUrl) throw new ConfigError('No baseUrl in the project config. Set baseUrl, or pass a full URL.');
  return config.baseUrl.replace(/\/+$/, '') + (p.startsWith('/') ? p : '/' + p);
}

export const slug = (s: string) => s.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'page';

const UNREACHABLE = /ERR_CONNECTION_REFUSED|ECONNREFUSED|ERR_NAME_NOT_RESOLVED|ERR_ADDRESS_UNREACHABLE|ERR_CONNECTION_RESET|ERR_CONNECTION_TIMED_OUT|ENOTFOUND/;

type Session = Awaited<ReturnType<BrowserContext['storageState']>>;

async function logIn(browser: Browser, config: ProjectConfig, repoRoot: string, user: string): Promise<Session> {
  const link = loginLink(config, repoRoot, user);
  const context = await browser.newContext({ ignoreHTTPSErrors: config.ignoreHttpsErrors === true });
  try {
    const page = await context.newPage();
    await page.goto(link, { waitUntil: 'domcontentloaded' }).catch(() => { throw new ConfigError(`Could not open the login link for "${user}".`); });
    const state = await context.storageState();
    if (!state.cookies.some((c) => /^S?SESS/.test(c.name))) throw new ConfigError(`Logging in as "${user}" did not start a session.`);
    return state;
  } finally {
    await context.close().catch(() => undefined);
  }
}

const settleAnimations = (page: Page) => page.evaluate(() => Promise.race([
  Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))),
  new Promise((done) => { setTimeout(done, 2000); }),
]).then(() => undefined));

const axeKey = (id: string, target: string) => `${id} ${target}`;

interface AuditOptions { steps?: Step[]; session?: Session; mask: string[]; knownAxe?: Set<string> }

async function auditWidth(
  browser: Browser, config: ProjectConfig, url: string, width: number, shotPath: string, opts: AuditOptions,
): Promise<{ result: WidthResult; axeKeys: string[] }> {
  let axeKeys: string[] = [];
  const limitMs = opts.steps ? 180_000 : 60_000;
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: config.ignoreHttpsErrors === true,
    reducedMotion: opts.steps ? 'no-preference' : 'reduce',
    storageState: opts.session,
  });
  const res: WidthResult = {
    width, ok: false, status: null, screenshot: shotPath,
    consoleErrors: [], pageErrors: [], failedRequests: [], axe: [], overflowX: false,
  };
  const work = async () => {
    context.setDefaultTimeout(60_000);
    await context.route('**/*', async (route) => {
      const req = route.request();
      const host = hostOf(req.url());
      if (host && isAnalyticsHost(host)) return route.abort('blockedbyclient');
      if (req.isNavigationRequest() && !req.frame().parentFrame() && !isLocalHost(host)) return route.abort('blockedbyclient');
      if (req.method() !== 'GET' && req.method() !== 'HEAD' && req.method() !== 'OPTIONS' && !isLocalHost(host)) {
        return route.abort('blockedbyclient');
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (/^Failed to load resource/i.test(t)) return; // reported under failedRequests
      res.consoleErrors.push(t);
    });
    page.on('pageerror', (e) => res.pageErrors.push(String(e.message ?? e)));
    page.on('response', (r) => {
      if (r.status() >= 400 && !isAnalyticsHost(hostOf(r.url()))) res.failedRequests.push(`${r.status()} ${r.request().method()} ${r.url()}`);
    });
    page.on('requestfailed', (r) => {
      const h = hostOf(r.url());
      if (isAnalyticsHost(h)) return;
      const why = r.failure()?.errorText ?? 'failed';
      if (/ERR_ABORTED/.test(why)) return;
      res.failedRequests.push(`${why} ${r.method()} ${r.url()}`);
    });
    let resp;
    try {
      resp = await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
    } catch (e) {
      const msg = String((e as Error).message);
      if (UNREACHABLE.test(msg)) throw new UnreachableError(`Site not reachable at ${url}. Start it, then retry.`);
      throw e;
    }
    res.status = resp?.status() ?? null;
    await page.evaluate(() => document.fonts.ready).catch(() => undefined);
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
    if (opts.steps) {
      res.steps = await runSteps(page, opts.steps);
      await settleAnimations(page);
    } else {
      await page.addStyleTag({
        content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}',
      });
    }
    res.overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    try {
      const axe = await new AxeBuilder({ page }).analyze();
      const severe = axe.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => ({ ...v, targets: v.nodes.map((n) => n.target.flat().join(' ')) }));
      axeKeys = severe.flatMap((v) => v.targets.map((t) => axeKey(v.id, t)));
      res.axe = severe
        .map((v) => ({ id: v.id, impact: String(v.impact), help: v.help, targets: v.targets.filter((t) => !opts.knownAxe?.has(axeKey(v.id, t))) }))
        .filter((v) => v.targets.length > 0)
        .map((v) => ({ ...v, count: v.targets.length, targets: v.targets.slice(0, 3) }));
      if (opts.knownAxe) res.axeKnown = axeKeys.filter((k) => opts.knownAxe!.has(k)).length;
    } catch (e) {
      res.error = `axe failed: ${(e as Error).message}`.slice(0, 200);
    }
    const mask = opts.mask.map((s) => page.locator(s));
    await page.screenshot({ path: shotPath, fullPage: !opts.steps, animations: 'disabled', caret: 'hide', mask, scale: 'css' });
  };
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      work(),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`Timed out after ${limitMs / 1000}s`)), limitMs); }),
    ]);
  } catch (e) {
    if (e instanceof UnreachableError) throw e;
    res.error = String((e as Error).message).slice(0, 200);
  } finally {
    if (timer) clearTimeout(timer);
    await context.close().catch(() => undefined);
  }
  const isIgnored = (text: string) => (config.ignoreErrors ?? []).some((known) => text.includes(known));
  for (const key of ['consoleErrors', 'pageErrors', 'failedRequests'] as const) {
    const kept = res[key].filter((text) => !isIgnored(text));
    if (kept.length < res[key].length) res.ignored = (res.ignored ?? 0) + res[key].length - kept.length;
    res[key] = kept;
  }
  res.ok = !res.error && !res.steps?.failed && res.status !== null && res.status < 400 && res.consoleErrors.length === 0 && res.pageErrors.length === 0 &&
    res.failedRequests.length === 0 && res.axe.length === 0 && !res.overflowX;
  return { result: res, axeKeys };
}

function padTo(png: PNG, width: number, height: number): PNG {
  if (png.width === width && png.height === height) return png;
  const out = new PNG({ width, height });
  for (let i = 0; i < out.data.length; i += 4) out.data.set([255, 0, 255, 255], i);
  PNG.bitblt(png, out, 0, 0, png.width, png.height, 0, 0);
  return out;
}

function diff(basePath: string, newPath: string, diffPath: string): { ratio: number } {
  const base = PNG.sync.read(readFileSync(basePath));
  const now = PNG.sync.read(readFileSync(newPath));
  const size = [Math.max(base.width, now.width), Math.max(base.height, now.height)] as const;
  const a = padTo(base, ...size);
  const b = padTo(now, ...size);
  const out = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, out.data, a.width, a.height, { threshold: 0.1 });
  writeFileSync(diffPath, PNG.sync.write(out));
  return { ratio: n / (a.width * a.height) };
}

export async function runPage(
  config: ProjectConfig, url: string, label: string, runDir: string, opts: PageOptions,
): Promise<WidthResult[]> {
  const widths = opts.widths ?? (opts.full ? config.widths?.full : config.widths?.default) ?? (opts.full ? [375, 768, 1024, 1280, 1440] : [375, 1280]);
  const name = [slug(label === 'url' ? url : label), opts.steps?.name, opts.as && `as-${slug(opts.as)}`].filter(Boolean).join('--');
  const tolerance = opts.tolerance ?? config.tolerance ?? 0.001;
  const mask = [...(config.mask ?? []), ...(opts.mask ?? [])];
  const shotDir = join(runDir, opts.baseline ? 'baseline' : 'screens');
  const diffDir = join(runDir, 'diff');
  const baseDir = join(runDir, 'baseline');
  mkdirSync(shotDir, { recursive: true });
  if (opts.compare) mkdirSync(diffDir, { recursive: true });
  const browser = await launchBrowser(config);
  const results: WidthResult[] = [];
  try {
    const session = opts.as ? await logIn(browser, config, opts.repoRoot, opts.as) : undefined;
    for (const w of widths) {
      const shot = join(shotDir, `${name}-${w}.png`);
      const basePath = join(baseDir, `${name}-${w}.png`);
      const axePath = join(baseDir, `${name}-${w}.axe.json`);
      const knownAxe = opts.compare && existsSync(axePath) ? new Set<string>(JSON.parse(readFileSync(axePath, 'utf8'))) : undefined;
      const once = async () => {
        const { result: r, axeKeys } = await auditWidth(browser, config, url, w, shot, { steps: opts.steps?.list, session, mask, knownAxe });
        if (opts.baseline) {
          writeFileSync(axePath, JSON.stringify(axeKeys));
          r.ok = !r.error && !r.steps?.failed && r.status !== null && r.status < 400;
        }
        if (opts.compare) {
          if (!existsSync(basePath)) {
            r.error = `No baseline at ${basePath}. Run with --baseline first.`;
            r.ok = false;
          } else {
            r.baseline = basePath;
            const dpath = join(diffDir, `${name}-${w}.png`);
            const d = diff(basePath, shot, dpath);
            r.changedRatio = Math.round(d.ratio * 1e6) / 1e6;
            r.changed = d.ratio > tolerance;
            if (d.ratio > 0) r.diffImage = dpath;
            if (r.changed) r.ok = false;
          }
        }
        return r;
      };
      let r = await once();
      if (!r.ok && !r.error?.startsWith('No baseline')) {
        const r2 = await once();
        if (r2.ok) { r = r2; r.flaky = true; } else r = r2;
      }
      results.push(r);
    }
  } finally {
    await browser.close().catch(() => undefined);
  }
  return results.map((r) => ({
    ...r,
    consoleErrors: lim(r.consoleErrors), pageErrors: lim(r.pageErrors), failedRequests: lim(r.failedRequests),
    axe: r.axe.slice(0, 5),
  }));
}
