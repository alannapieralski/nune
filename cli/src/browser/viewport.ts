const MIN_SIDE = 200;
const MAX_SIDE = 4000;

export const isViewportSide = (side: unknown) =>
  typeof side === 'number' && Number.isInteger(side) && side >= MIN_SIDE && side <= MAX_SIDE;
