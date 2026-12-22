import { readFileSync, writeFileSync } from 'node:fs';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const COLOUR_THRESHOLD = 0.1;
const FULL = 255;
const NONE = 0;
const PADDING_COLOUR = Uint8Array.from([FULL, NONE, FULL, FULL]);

function readPng(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

/** Extends an image with the padding colour, so the added part counts as changed. */
function padTo(image: PNG, width: number, height: number): PNG {
  if (image.width === width && image.height === height) {
    return image;
  }

  const padded = new PNG({
    width,
    height,
  });

  for (let offset = 0; offset < padded.data.length; offset += PADDING_COLOUR.length) {
    padded.data.set(PADDING_COLOUR, offset);
  }

  PNG.bitblt(image, padded, 0, 0, image.width, image.height, 0, 0);

  return padded;
}

/** Writes an image of the differences and returns the share of pixels that changed. */
function diffScreenshots(baselinePath: string, screenshotPath: string, diffPath: string): number {
  const baseline = readPng(baselinePath);
  const screenshot = readPng(screenshotPath);
  const width = Math.max(baseline.width, screenshot.width);
  const height = Math.max(baseline.height, screenshot.height);
  const diff = new PNG({
    width,
    height,
  });
  const baselineData = padTo(baseline, width, height).data;
  const screenshotData = padTo(screenshot, width, height).data;
  const options = {
    threshold: COLOUR_THRESHOLD,
  };
  const changedPixels = pixelmatch(baselineData, screenshotData, diff.data, width, height, options);
  writeFileSync(diffPath, PNG.sync.write(diff));

  return changedPixels / (width * height);
}

export {
  diffScreenshots,
};
