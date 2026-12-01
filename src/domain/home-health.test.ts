import { homeHealth } from './home-health';

describe('homeHealth', () => {
  it('is unknown with no scans, with no percentage and no made-up number', () => {
    expect(homeHealth([])).toEqual({ state: 'unknown' });
  });

  it('is the average of the scores, rounded', () => {
    expect(homeHealth([90, 80])).toEqual({ state: 'healthy', percent: 85 });
    expect(homeHealth([90, 81])).toEqual({ state: 'healthy', percent: 86 });
  });

  it('is based on only the last 10 scores, newest first', () => {
    const recent = Array<number>(10).fill(20);
    const older = Array<number>(5).fill(100);
    expect(homeHealth([...recent, ...older])).toEqual({ state: 'bleaching', percent: 20 });
  });

  it('works with fewer than 10 scores', () => {
    expect(homeHealth([60])).toEqual({ state: 'worried', percent: 60 });
  });

  it.each([
    [100, 'healthy'],
    [75, 'healthy'],
    [74, 'worried'],
    [45, 'worried'],
    [44, 'bleaching'],
    [0, 'bleaching'],
  ] as const)('a health of %i is %s', (score, state) => {
    expect(homeHealth([score])).toEqual({ state, percent: score });
  });

  it('decides the state from the rounded percentage that is shown', () => {
    // 74.5 rounds to 75, and the screen would say 75%, so the anemone is healthy.
    expect(homeHealth([75, 74])).toEqual({ state: 'healthy', percent: 75 });
    expect(homeHealth([45, 44])).toEqual({ state: 'worried', percent: 45 });
  });
});
