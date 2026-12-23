import { describe, expect, it } from 'vitest';
import { failureReasons } from '../../../src/shared/web/page/failure_reasons.js';
import { emptyResult } from '../../../src/shared/web/page/width_result.js';

const loaded = {
  ...emptyResult(800, ''),
  status: 200,
};

describe('failureReasons', () => {
  it('names each reason once, and tells missing images from other failed requests', () => {
    const missingImage = '404 GET http://localhost/files/poster.JPG?h=1';

    const result = {
      ...loaded,
      overflowX: true,
      failedRequests: [missingImage, missingImage, '500 GET http://localhost/api'],
    };

    expect(failureReasons([result, result])).toBe('sideways scroll, missing images, failed requests');
  });

  it('gives only the status when the page itself was refused', () => {
    expect(failureReasons([{
      ...loaded,
      status: 403,
      failedRequests: ['403 GET http://localhost/node/1/edit'],
    }])).toBe('status 403');
  });

  it('names the failed step and the accessibility rules', () => {
    expect(failureReasons([{
      ...loaded,
      steps: {
        passed: 1,
        total: 3,
        failed: {
          step: 2,
          action: 'click',
          error: 'gone',
        },
      },
      axe: [{
        id: 'button-name',
        impact: 'critical',
        help: '',
        targets: [],
        count: 1,
      }],
    }])).toBe('step 2, accessibility (button-name)');
  });
});
