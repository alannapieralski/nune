import type { Locator, Page } from 'playwright-core';
import { parse } from 'yaml';
import { UsageError } from '../core/args.js';
import { findCssMismatch } from './expect-css.js';

export interface Expectation {
  selector?: string; url?: string; visible?: boolean; focused?: boolean; reachable?: boolean;
  text?: string; value?: string; count?: number; attr?: Record<string, string | null>; css?: Record<string, string>;
}
export interface Step { action: string; describe: string; run: (page: Page) => Promise<void> }
export interface StepOutcome { passed: number; total: number; failed?: { step: number; action: string; error: string } }

export const STEP_TIMEOUT = 5000;
const EXPECT_KEYS = ['selector', 'url', 'visible', 'focused', 'reachable', 'text', 'value', 'count', 'attr', 'css'];

/** Finds why a real pointer could not use the element where it is now. Runs in the page. */
function findObstruction(el: Element): string {
  const rects = [...el.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
  if (rects.length === 0) return 'it has no size';
  for (const r of rects) {
    for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]]) {
      const x = r.left + r.width * fx;
      const y = r.top + r.height * fy;
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return `part of it is outside the viewport (${Math.round(x)}, ${Math.round(y)})`;
      const top = document.elementFromPoint(x, y);
      if (top && (el === top || el.contains(top))) continue;
      const cls = top?.getAttribute('class')?.trim().split(/\s+/)[0];
      return `it is covered or clipped at (${Math.round(x)}, ${Math.round(y)}); found ${top ? top.tagName.toLowerCase() + (top.id ? '#' + top.id : cls ? '.' + cls : '') : 'nothing'}`;
    }
  }
  return '';
}

async function findMismatch(page: Page, e: Expectation): Promise<string> {
  if (e.url !== undefined && !page.url().includes(e.url)) return `url is ${page.url()}, expected it to contain ${e.url}`;
  if (!e.selector) return '';
  const target = page.locator(e.selector);
  const count = await target.count();
  if (e.count !== undefined && count !== e.count) return `${e.selector} matched ${count}, expected ${e.count}`;
  const readsElement = [e.visible === true, e.focused, e.reachable, e.text, e.value, e.attr, e.css].some((v) => v !== undefined && v !== false);
  if (count === 0) return readsElement ? `nothing matches ${e.selector}` : '';
  if (e.visible !== undefined && (await target.isVisible()) !== e.visible) return `${e.selector} is ${e.visible ? 'not visible' : 'visible'}`;
  if (e.focused !== undefined && (await target.evaluate((el) => el === document.activeElement)) !== e.focused) return `${e.selector} ${e.focused ? 'does not have' : 'has'} focus`;
  if (e.reachable !== undefined) {
    const why = await target.evaluate(findObstruction);
    if (e.reachable && why) return `${e.selector} is not reachable: ${why}`;
    if (!e.reachable && !why) return `${e.selector} is reachable`;
  }
  if (e.text !== undefined) {
    const actual = (await target.innerText()).replace(/\s+/g, ' ').trim();
    if (!actual.includes(e.text)) return `${e.selector} text is "${actual.slice(0, 80)}", expected "${e.text}"`;
  }
  if (e.value !== undefined && (await target.inputValue()) !== e.value) return `${e.selector} value is "${await target.inputValue()}", expected "${e.value}"`;
  if (e.css) {
    const wrong = await findCssMismatch(target, e.css);
    if (wrong) return `${e.selector} ${wrong}`;
  }
  for (const [name, expected] of Object.entries(e.attr ?? {})) {
    const actual = await target.getAttribute(name);
    if (actual !== expected) return `${e.selector} ${name} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`;
  }
  return '';
}

async function expectSoon(page: Page, e: Expectation): Promise<void> {
  const deadline = Date.now() + STEP_TIMEOUT;
  for (;;) {
    let mismatch: string;
    try { mismatch = await findMismatch(page, e); } catch (err) { mismatch = (err as Error).message.split('\n')[0]; }
    if (!mismatch) return;
    if (Date.now() > deadline) throw new Error(mismatch);
    await page.waitForTimeout(100);
  }
}

const isText = (v: unknown): v is string => typeof v === 'string' && v !== '';
const isSize = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && n >= 200 && n <= 4000);

function buildRun(action: string, v: any): Step['run'] | null {
  const on = (use: (l: Locator) => Promise<unknown>) => (isText(v) ? async (page: Page) => { await use(page.locator(v)); } : null);
  switch (action) {
    case 'click': return on((l) => l.click());
    case 'hover': return on((l) => l.hover());
    case 'focus': return on((l) => l.focus());
    case 'scrollTo': return on((l) => l.scrollIntoViewIfNeeded());
    case 'press': return isText(v) ? (page) => page.keyboard.press(v) : null;
    case 'type': return isText(v?.into) && typeof v.text === 'string' ? async (page) => { await page.locator(v.into).click(); await page.locator(v.into).pressSequentially(v.text); } : null;
    case 'select': return isText(v?.from) && v.option !== undefined ? async (page) => { await page.locator(v.from).selectOption(String(v.option)); } : null;
    case 'resize': return isSize(v) ? (page) => page.setViewportSize({ width: v[0], height: v[1] }) : null;
    case 'wait': return typeof v === 'number' ? (page) => page.waitForTimeout(v) : on((l) => l.waitFor());
    case 'expect': {
      if (!v || typeof v !== 'object' || (!isText(v.selector) && !isText(v.url))) return null;
      const keys = Object.keys(v);
      if (keys.some((k) => !EXPECT_KEYS.includes(k)) || (keys.length === 1 && v.selector)) return null;
      return (page) => expectSoon(page, v as Expectation);
    }
    default: return null;
  }
}

export function parseSteps(text: string): Step[] {
  const doc = parse(text) as unknown;
  if (!Array.isArray(doc) || doc.length === 0) throw new UsageError('A steps file is a YAML list, e.g. "- click: \'#tab-2\'".');
  return doc.map((item, i) => {
    const entries = item && typeof item === 'object' ? Object.entries(item) : [];
    const run = entries.length === 1 ? buildRun(entries[0][0], entries[0][1]) : null;
    if (!run) throw new UsageError(`Step ${i + 1} is not valid: ${JSON.stringify(item)}. Use click, hover, focus, scrollTo, press, type {into, text}, select {from, option}, resize [w, h], wait, or expect {selector or url, and ${EXPECT_KEYS.slice(2).join(', ')}}.`);
    return { action: entries[0][0], describe: JSON.stringify(item).slice(0, 150), run };
  });
}

export async function runSteps(page: Page, steps: Step[]): Promise<StepOutcome> {
  page.setDefaultTimeout(STEP_TIMEOUT);
  for (const [i, step] of steps.entries()) {
    try { await step.run(page); } catch (e) {
      return { passed: i, total: steps.length, failed: { step: i + 1, action: step.describe, error: (e as Error).message.split('\n')[0].slice(0, 250) } };
    }
  }
  return { passed: steps.length, total: steps.length };
}
