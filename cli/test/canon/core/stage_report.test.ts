import { describe, expect, it } from 'vitest';
import { stageMinutes } from '../../../src/canon/core/run/stage_report.js';

describe('stageMinutes', () => {
  it('adds up repeated stages and leaves out the time a run was stopped', () => {
    const stamps = [
      {
        stage: 'start',
        at: '2026-01-01T09:00:00Z',
      },
      {
        stage: 'implement',
        at: '2026-01-01T09:05:00Z',
      },
      {
        stage: 'stopped',
        at: '2026-01-01T09:15:00Z',
      },
      {
        stage: 'implement',
        at: '2026-01-01T11:00:00Z',
      },
      {
        stage: 'stopped',
        at: '2026-01-01T11:01:00Z',
      },
    ];

    expect([...stageMinutes(stamps)]).toEqual([['start', 5], ['implement', 11]]);
  });

  it('counts the last stage up to now', () => {
    const stamps = [{
      stage: 'review',
      at: '2026-01-01T09:00:00Z',
    }];

    expect([...stageMinutes(stamps, '2026-01-01T09:30:00Z')]).toEqual([['review', 30]]);
  });
});
