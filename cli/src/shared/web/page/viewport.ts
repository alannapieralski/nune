const MIN_SIDE = 200;
const MAX_SIDE = 4000;

function isViewportSide(side: unknown): boolean {
  return typeof side === 'number' && Number.isInteger(side) && side >= MIN_SIDE && side <= MAX_SIDE;
}

export {
  isViewportSide,
  MAX_SIDE,
  MIN_SIDE,
};
