import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { diffScreenshots } from '../../../src/shared/web/audit/screenshot_diff.js';
import { makeTempDir } from '../../support/paths.js';

const SIDE = 4;
const OPAQUE = 255;

type Colour = [number, number, number];

function writeImage(path: string, [red, green, blue]: Colour): void {
  const image = new PNG({
    width: SIDE,
    height: SIDE,
  });

  for (let offset = 0; offset < image.data.length; offset += 4) {
    image.data.set([red, green, blue, OPAQUE], offset);
  }

  writeFileSync(path, PNG.sync.write(image));
}

function changedShare(before: Colour, after: Colour): number {
  const folder = makeTempDir();
  const paths = [join(folder, 'before.png'), join(folder, 'after.png'), join(folder, 'diff.png')] as const;

  writeImage(paths[0], before);
  writeImage(paths[1], after);

  return diffScreenshots(...paths);
}

describe('diffScreenshots', () => {
  it.each<[string, Colour, Colour]>([
    ['blue to a lighter blue', [0, 0, 255], [51, 51, 255]],
    ['green to an olive green', [0, 102, 0], [51, 102, 0]],
    ['white to pink', [255, 255, 255], [255, 180, 180]],
    ['black to dark grey', [0, 0, 0], [40, 40, 40]],
  ])('counts a change from %s', (_change, before, after) => {
    expect(changedShare(before, after)).toBe(1);
  });

  it('ignores a change too small to see', () => {
    expect(changedShare([200, 200, 200], [202, 202, 202])).toBe(0);
  });
});
