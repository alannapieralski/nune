import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TestProject } from '../../support/project.js';
import { TestSite } from '../../support/site.js';

let site: TestSite;

beforeAll(async () => {
  site = await new TestSite().start();
});

afterAll(() => site.stop());

async function runSteps(page: string, steps: string) {
  const project = new TestProject({
    baseUrl: site.url,
    widths: {
      default: [800],
    },
  });

  project.write('steps.yml', steps);

  const { exitCode, report } = await project.nune('page', page, '--steps', 'steps.yml');

  return {
    exitCode,
    report,
    steps: report.results[0].steps,
  };
}

describe('nune page --steps', () => {
  it('types, clicks and checks what the page shows', async () => {
    const { exitCode, report, steps } = await runSteps('/panel', `
- type: { into: "#q", text: dance }
- expect: { selector: "#q", value: dance, focused: true }
- expect: { selector: "#overlay", visible: false }
- click: "#open"
- expect: { selector: "#open", attr: { aria-expanded: "true", hidden: null }, focused: true }
- expect: { selector: "#overlay .tall", visible: true, text: Results, reachable: true }
`);

    expect(steps).toEqual({
      passed: 6,
      total: 6,
    });

    expect(exitCode).toBe(0);
    expect(report.results[0].screenshot).toMatch(/panel--steps-800\.png$/);
  });

  it('hovers, presses, selects, scrolls, resizes, focuses and waits', async () => {
    const { steps } = await runSteps('/controls', `
- wait: ".late"
- hover: "#action"
- expect: { selector: "#log", text: hovered }
- focus: "#search"
- press: Escape
- expect: { selector: "#log", text: escaped }
- select: { from: "#colour", option: blue }
- expect: { selector: "#log", text: blue }
- expect: { selector: "#footer-link", reachable: false }
- scrollTo: "#footer-link"
- expect: { selector: "#footer-link", reachable: true }
- resize: [900, 600]
- wait: 50
- expect: { selector: "#log", text: resized 900x600 }
- expect: { selector: li, count: 2 }
- expect: { selector: .missing, count: 0 }
- expect: { selector: h1, css: { display: block } }
- expect: { url: /controls }
`);

    expect(steps).toEqual({
      passed: 18,
      total: 18,
    });
  });

  it('waits for an expectation to come true', async () => {
    expect((await runSteps('/controls', '- expect: { selector: .late, visible: true }')).steps).toEqual({
      passed: 1,
      total: 1,
    });
  });

  it('finds the steps file in the run folder', async () => {
    const project = new TestProject({
      baseUrl: site.url,
      widths: {
        default: [800],
      },
    });

    await project.nune('start', 'ABC-1');
    project.writeRun('ABC-1', 'open.yml', '- click: "#open"');

    expect((await project.nune('page', '/panel', '--steps', 'open.yml')).report.results[0].steps).toEqual({
      passed: 1,
      total: 1,
    });
  });

  it('refuses a steps file that is not valid', async () => {
    const project = new TestProject({
      baseUrl: site.url,
    });

    project.write('steps.yml', '- clik: a');
    expect((await project.nune('page', '/panel', '--steps', 'steps.yml')).exitCode).toBe(2);
  });

  it.concurrent('stops at a link that leaves the local site', async () => {
    const { steps } = await runSteps('/panel', '- click: "#away"\n- wait: 300\n- expect: { url: example.com }');

    expect(steps).toMatchObject({
      passed: 2,
      failed: {
        step: 3,
      },
    });
  });

  it.concurrent('puts the failed step in next', async () => {
    const { exitCode, report } = await runSteps('/panel', '- expect: { selector: h1, text: Other }');

    expect(exitCode).toBe(1);
    expect(report.next).toBe('Step 1 failed: h1 text is "Panel", expected "Other"');
  });
});

describe.concurrent('a failed expectation says why', () => {
  it.each([
    ['{ url: /elsewhere }', /^url is http.*\/controls, expected it to contain \/elsewhere$/],
    ['{ selector: li, count: 3 }', /^li matched 2, expected 3$/],
    ['{ selector: .missing, visible: true }', /^nothing matches \.missing$/],
    ['{ selector: h1, visible: false }', /^h1 is visible$/],
    ['{ selector: "#zero", visible: true }', /^#zero is not visible$/],
    ['{ selector: "#search", focused: true }', /^#search does not have focus$/],
    ['{ selector: "#search", value: x }', /^#search value is "", expected "x"$/],
    ['{ selector: "#action", attr: { type: submit } }', /^#action type is "button", expected "submit"$/],
    ['{ selector: h1, css: { font-size: 1px } }', /^h1 font-size is "32px", expected "1px"$/],
    ['{ selector: h1, reachable: false }', /^h1 is reachable$/],
    ['{ selector: "#zero", reachable: true }', /^#zero is not reachable: it has no size$/],
    ['{ selector: "#footer-link", reachable: true }', /^#footer-link is not reachable: part of it is outside the viewport \(\d+, \d+\)$/],
    ['{ selector: h1, value: x }', /^locator\.inputValue: Error: Node is not an <input>/],
  ])('%s', async (expectation, reason) => {
    const { steps } = await runSteps('/controls', `- expect: ${expectation}`);

    expect(steps.failed.error).toMatch(reason);
  });

  it('even for a link that counts as visible but is clipped away', async () => {
    const { steps } = await runSteps('/panel', '- click: "#open"\n- expect: { selector: "#cta", visible: true }\n- expect: { selector: "#cta", reachable: true }');

    expect(steps).toMatchObject({
      passed: 2,
      failed: {
        step: 3,
      },
    });

    expect(steps.failed.error).toMatch(/^#cta is not reachable: it is covered or clipped at \(\d+, \d+\); found /);
  });
});
