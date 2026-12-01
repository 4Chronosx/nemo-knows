import {
  CAUSES,
  chooseCause,
  emptyProgress,
  filledSlots,
  type Progress,
  recordScan,
  scansToday,
} from './progress';

// Local time, so these hold in any timezone the tests run in.
const at = (hour: number, minute = 0, day = 29) => new Date(2026, 10, day, hour, minute);

/** Records `count` scans one minute apart starting at `start`. */
function scanTimes(progress: Progress, count: number, start: Date, score = 80): Progress {
  let current = progress;
  for (let i = 0; i < count; i++) {
    current = recordScan(current, score, new Date(start.getTime() + i * 60_000));
  }
  return current;
}

describe('a new record', () => {
  it('starts empty, on the coral cause', () => {
    expect(emptyProgress()).toEqual({
      day: '',
      scansToday: 0,
      fundedActions: 0,
      log: [],
      cause: 'coral',
      scores: [],
    });
    expect(scansToday(emptyProgress(), at(9))).toBe(0);
    expect(filledSlots(emptyProgress(), at(9))).toBe(0);
  });

  it('offers the four causes', () => {
    expect(CAUSES.map((cause) => cause.id)).toEqual(['coral', 'turtle', 'mangrove', 'cleanup']);
  });
});

describe('recordScan', () => {
  it('adds one to today and keeps the score', () => {
    const next = recordScan(emptyProgress(), 82, at(9));
    expect(scansToday(next, at(9, 5))).toBe(1);
    expect(next.scores).toEqual([82]);
    expect(next.fundedActions).toBe(0);
    expect(next.log).toEqual([]);
  });

  it('does not change the record it was given', () => {
    const before = emptyProgress();
    recordScan(before, 70, at(9));
    expect(before).toEqual(emptyProgress());
  });

  it('counts repeat scans of the same product', () => {
    const next = scanTimes(emptyProgress(), 3, at(9), 80);
    expect(scansToday(next, at(10))).toBe(3);
    expect(next.scores).toEqual([80, 80, 80]);
  });

  it('keeps scores newest first and only the last 10', () => {
    let progress = emptyProgress();
    for (let score = 1; score <= 12; score++) progress = recordScan(progress, score, at(9, score));
    expect(progress.scores).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
  });
});

describe('the 5th scan of the day', () => {
  it('adds a funded action and a log entry for the chosen cause', () => {
    const progress = scanTimes(chooseCause(emptyProgress(), 'turtle'), 5, at(9));
    expect(progress.fundedActions).toBe(1);
    expect(progress.log).toEqual([
      { cause: 'turtle', label: 'Turtle nest protected', at: at(9, 4).toISOString() },
    ]);
  });

  it('does not fire on the 1st to 4th scans', () => {
    const progress = scanTimes(emptyProgress(), 4, at(9));
    expect(progress.fundedActions).toBe(0);
    expect(progress.log).toEqual([]);
  });

  it('fires again on the 10th scan, for the cause chosen by then', () => {
    let progress = scanTimes(emptyProgress(), 5, at(9));
    progress = chooseCause(progress, 'cleanup');
    progress = scanTimes(progress, 5, at(10));
    expect(progress.fundedActions).toBe(2);
    expect(progress.log.map((entry) => entry.cause)).toEqual(['cleanup', 'coral']);
  });

  it('writes the log newest first and keeps the latest 20', () => {
    // 110 scans a minute apart would spill over midnight, so spread them across days.
    let progress = emptyProgress();
    for (let day = 1; day <= 22; day++) progress = scanTimes(progress, 5, at(9, 0, day), 60);
    expect(progress.fundedActions).toBe(22);
    expect(progress.log).toHaveLength(20);
    expect(progress.log[0]?.at).toBe(at(9, 4, 22).toISOString());
    expect(progress.log[19]?.at).toBe(at(9, 4, 3).toISOString());
  });

  it('counts scans, not distinct products, so 5 repeats fund an action', () => {
    expect(scanTimes(emptyProgress(), 5, at(9), 90).fundedActions).toBe(1);
  });
});

describe('the 5-slot tracker', () => {
  it.each([
    [0, 0],
    [1, 1],
    [4, 4],
    [5, 5],
    [6, 1],
    [9, 4],
    [10, 5],
    [11, 1],
  ])('after %i scans it shows %i filled', (count, filled) => {
    const progress = scanTimes(emptyProgress(), count, at(8));
    expect(filledSlots(progress, at(20))).toBe(filled);
  });
});

describe('the daily rollover', () => {
  it('starts a new day at local midnight, not before', () => {
    const progress = scanTimes(emptyProgress(), 3, at(23, 50));
    expect(scansToday(progress, at(23, 59))).toBe(3);
    expect(scansToday(progress, at(0, 0, 30))).toBe(0);
    expect(filledSlots(progress, at(0, 0, 30))).toBe(0);
  });

  it('counts the first scan after midnight as 1, and keeps the scores', () => {
    let progress = scanTimes(emptyProgress(), 4, at(23, 50));
    progress = recordScan(progress, 70, at(0, 1, 30));
    expect(scansToday(progress, at(0, 2, 30))).toBe(1);
    // That is the 5th scan in a row but only the 1st of the new day, so no action yet.
    expect(progress.fundedActions).toBe(0);
    expect(progress.scores).toHaveLength(5);
  });

  it('funds on the 5th scan of the new day, not of the running total', () => {
    let progress = scanTimes(emptyProgress(), 3, at(23, 50));
    progress = scanTimes(progress, 5, at(0, 5, 30));
    expect(progress.fundedActions).toBe(1);
    expect(progress.log).toHaveLength(1);
  });

  it('keeps funded actions and the log across days', () => {
    let progress = scanTimes(emptyProgress(), 5, at(9));
    progress = scanTimes(progress, 5, at(9, 0, 30));
    expect(progress.fundedActions).toBe(2);
    expect(scansToday(progress, at(12, 0, 30))).toBe(5);
  });

  it('does not use the UTC day', () => {
    // 1am on the 30th is a new local day, even where UTC is still on the 29th.
    const progress = scanTimes(emptyProgress(), 2, at(23, 0));
    expect(scansToday(progress, at(1, 0, 30))).toBe(0);
  });

  it('shows nothing for a day other than the stored one, even an earlier one', () => {
    // A phone clock set back: that is not the stored day, so today reads as empty.
    const progress = scanTimes(emptyProgress(), 2, at(9, 0, 30));
    expect(scansToday(progress, at(9, 0, 29))).toBe(0);
  });
});

describe('chooseCause', () => {
  it('changes only the cause', () => {
    const before = scanTimes(emptyProgress(), 2, at(9));
    const after = chooseCause(before, 'mangrove');
    expect(after).toEqual({ ...before, cause: 'mangrove' });
  });
});
