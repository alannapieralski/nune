import { describe, expect, it } from 'vitest';
import { parseSteps } from '../../../src/shared/web/steps/steps.js';

describe('parseSteps', () => {
  it('reads every kind of step', () => {
    const steps = parseSteps(`
- click: "#open"
- hover: "#open"
- focus: "#q"
- scrollTo: "#footer"
- press: Escape
- type: { into: "#q", text: "" }
- select: { from: "#colour", option: 2 }
- resize: [900, 600]
- wait: 100
- wait: ".results"
- expect: { selector: "#q", visible: true }
- expect: { url: /search }
`);

    expect(steps.map((step) => step.action)).toEqual([
      'click', 'hover', 'focus', 'scrollTo', 'press', 'type', 'select', 'resize', 'wait', 'wait', 'expect', 'expect',
    ]);
  });

  it.each([
    ['an unknown action', '- clik: a'],
    ['two actions in one step', '- { click: a, hover: b }'],
    ['a step that is not a map', '- click'],
    ['an empty selector', '- click: ""'],
    ['a selector that is not text', '- hover: 3'],
    ['a key that is not text', '- press: 3'],
    ['typing without text', '- type: { into: a }'],
    ['typing into nothing', '- type: hello'],
    ['selecting without an option', '- select: { from: a }'],
    ['a size below 200', '- resize: [100, 600]'],
    ['a size with one side', '- resize: [600]'],
    ['an unknown expectation', '- expect: { selector: a, visble: true }'],
    ['an expectation without a selector or url', '- expect: { visible: true }'],
    ['a selector with nothing expected of it', '- expect: { selector: a }'],
    ['an expectation that is not a map', '- expect: a'],
    ['text expected without a selector', '- expect: { url: /a, text: Saved }'],
    ['a selector with only a url beside it', '- expect: { url: /a, selector: a }'],
    ['a count that is not a number', '- expect: { selector: a, count: "2" }'],
    ['a visibility that is not true or false', '- expect: { selector: a, visible: yes please }'],
    ['a misspelt key in a type step', '- type: { into: a, text: b, txet: c }'],
  ])('refuses %s', (_problem, text) => {
    expect(() => parseSteps(text)).toThrow(/^Step 1 is not valid/);
  });

  it('names the step that is wrong', () => {
    expect(() => parseSteps('- click: a\n- clik: b')).toThrow(/^Step 2 is not valid: \{"clik":"b"\}/);
  });

  it.each(['click: a', '[]', ''])('refuses "%s", which is not a list of steps', (text) => {
    expect(() => parseSteps(text)).toThrow(/^A steps file is a YAML list/);
  });
});
