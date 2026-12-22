import { readFileSync, writeFileSync } from 'node:fs';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const COLOUR_THRESHOLD = 0.1;
const PADDING_COLOUR = [255, 0, 255, 255];

const readPng = (path: string) => PNG.sync.read(readFileSync(path));

/** Extends an image with a colour no design uses, so the added part counts as changed. */
function padTo(image: PNG, width: number, height: number): PNG {
  if (image.width === width && image.height === height) return image;
  const padded = new PNG({ width, height });
  for (let offset = 0; offset < padded.data.length; offset += PADDING_COLOUR.length) {
    padded.data.set(PADDING_COLOUR, offset);
  }
  PNG.bitblt(image, padded, 0, 0, image.width, image.height, 0, 0);
  return padded;
}

/** Writes an image of the differences and returns the share of pixels that changed. */
export function diffScreenshots(baselinePath: string, screenshotPath: string, diffPath: string): number {
  const baseline = readPng(baselinePath);
  const screenshot = readPng(screenshotPath);
  const width = Math.max(baseline.width, screenshot.width);
  const height = Math.max(baseline.height, screenshot.height);
  const diff = new PNG({ width, height });
  const changedPixels = pixelmatch(
    padTo(baseline, width, height).data,
    padTo(screenshot, width, height).data,
    diff.data,
    width,
    height,
    { threshold: COLOUR_THRESHOLD },
  );
  writeFileSync(diffPath, PNG.sync.write(diff));
  return changedPixels / (width * height);
}
