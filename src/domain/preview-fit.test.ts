import { fitPreview, PREVIEW_ASPECT } from './preview-fit';

describe('PREVIEW_ASPECT', () => {
  it('is the shape of a portrait 4:3 photo: three wide for every four tall', () => {
    expect(PREVIEW_ASPECT).toBe(3 / 4);
  });
});

describe('fitPreview', () => {
  it('is limited by the height when the room is wide, so it does not run out of the top and bottom', () => {
    expect(fitPreview(400, 300, 0.75)).toEqual({ width: 225, height: 300 });
  });

  it('is limited by the width when the room is tall', () => {
    expect(fitPreview(300, 900, 0.75)).toEqual({ width: 300, height: 400 });
  });

  it('fills the room exactly when it is already the right shape', () => {
    expect(fitPreview(300, 400, 0.75)).toEqual({ width: 300, height: 400 });
  });

  it('works for a square or a landscape shape too', () => {
    expect(fitPreview(300, 500, 1)).toEqual({ width: 300, height: 300 });
    expect(fitPreview(400, 600, 2)).toEqual({ width: 400, height: 200 });
  });

  it('gives whole numbers, so the native view is never asked for a fraction of a pixel', () => {
    const { width, height } = fitPreview(333.7, 481.3, 0.75);
    expect(Number.isInteger(width)).toBe(true);
    expect(Number.isInteger(height)).toBe(true);
  });

  it('never gets bigger than the room it was given, and keeps the shape to within a pixel', () => {
    for (const roomWidth of [120, 250, 328, 372, 411.4, 600]) {
      for (const roomHeight of [90, 160, 364, 480, 733.3, 1000]) {
        const { width, height } = fitPreview(roomWidth, roomHeight, PREVIEW_ASPECT);
        expect(width).toBeLessThanOrEqual(roomWidth);
        expect(height).toBeLessThanOrEqual(roomHeight);
        // Rounding down can only lose less than a pixel on each side.
        expect(Math.abs(width / height - PREVIEW_ASPECT)).toBeLessThan(2 / height);
      }
    }
  });

  it.each([
    ['no width', 0, 400, 0.75],
    ['no height', 300, 0, 0.75],
    ['a negative size', -10, 400, 0.75],
    ['a size that is not a number', Number.NaN, 400, 0.75],
    ['no shape', 300, 400, 0],
    ['a negative shape', 300, 400, -1],
    ['a shape that is not a number', 300, 400, Number.NaN],
  ])('gives nothing to show for %s', (_label, width, height, aspect) => {
    expect(fitPreview(width, height, aspect)).toEqual({ width: 0, height: 0 });
  });
});
