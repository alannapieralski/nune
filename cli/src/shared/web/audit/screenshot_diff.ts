import { readFileSync, writeFileSync } from 'node:fs';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

type Size = {
  width: number;
  height: number;
};

const COLOUR_THRESHOLD = 0.1;
const FULL = 255;
const NONE = 0;
const PADDING_COLOUR = Uint8Array.from([FULL, NONE, FULL, FULL]);

function readPng(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

/** The size that holds both images. */
function sharedSize(first: PNG, second: PNG): Size {
  return {
    width: Math.max(first.width, second.width),
    height: Math.max(first.height, second.height),
  };
}

/** Extends an image with the padding colour, so the added part counts as changed. */
function padTo(image: PNG, size: Size): PNG {
  if (image.width === size.width && image.height === size.height) {
    return image;
  }

  const padded = new PNG(size);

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

  const size = sharedSize(baseline, screenshot);
  const paddedBaseline = padTo(baseline, size);
  const paddedScreenshot = padTo(screenshot, size);
  const diff = new PNG(size);

  const changedPixels = pixelmatch(paddedBaseline.data, paddedScreenshot.data, diff.data, size.width, size.height, {
    threshold: COLOUR_THRESHOLD,
  });

  writeFileSync(diffPath, PNG.sync.write(diff));

  const totalPixels = size.width * size.height;

  return changedPixels / totalPixels;
}

export {
  diffScreenshots,
};
