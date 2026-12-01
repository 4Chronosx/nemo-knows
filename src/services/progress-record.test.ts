import { chooseCause, emptyProgress, type Progress, recordScan } from '../domain/progress';
import { parseProgress, serializeProgress } from './progress-record';

function sample(): Progress {
  let progress = chooseCause(emptyProgress(), 'mangrove');
  for (let i = 0; i < 5; i++) {
    progress = recordScan(progress, 60 + i, new Date(2026, 10, 29, 9, i));
  }
  return progress;
}

describe('serializeProgress and parseProgress', () => {
  it('bring back a record exactly', () => {
    const progress = sample();
    expect(progress.fundedActions).toBe(1);
    expect(parseProgress(serializeProgress(progress))).toEqual(progress);
  });

  it('bring back an empty record', () => {
    expect(parseProgress(serializeProgress(emptyProgress()))).toEqual(emptyProgress());
  });

  it.each([
    ['text that is not JSON', 'not json'],
    ['an array', '[]'],
    ['another version', JSON.stringify({ v: 99, progress: emptyProgress() })],
    ['no progress', JSON.stringify({ v: 1 })],
    ['a bad cause', JSON.stringify({ v: 1, progress: { ...emptyProgress(), cause: 'whales' } })],
    ['a negative count', JSON.stringify({ v: 1, progress: { ...emptyProgress(), scansToday: -1 } })],
    ['a fractional total', JSON.stringify({ v: 1, progress: { ...emptyProgress(), fundedActions: 1.5 } })],
    ['a score over 100', JSON.stringify({ v: 1, progress: { ...emptyProgress(), scores: [101] } })],
    ['a non-numeric score', JSON.stringify({ v: 1, progress: { ...emptyProgress(), scores: ['9'] } })],
    ['a bad log entry', JSON.stringify({ v: 1, progress: { ...emptyProgress(), log: [{ cause: 'coral' }] } })],
    ['a log entry with a bad cause', JSON.stringify({ v: 1, progress: { ...emptyProgress(), log: [{ cause: 'x', label: 'a', at: 'b' }] } })],
  ])('rejects %s instead of loading part of it', (_name, json) => {
    expect(parseProgress(json)).toBeNull();
  });

  it('keeps only the newest 10 scores and 20 log entries if an older build stored more', () => {
    const scores = Array.from({ length: 15 }, (_, i) => i);
    const log = Array.from({ length: 25 }, (_, i) => ({
      cause: 'coral',
      label: 'Coral fragment planted',
      at: new Date(2026, 10, 1, 0, i).toISOString(),
    }));
    const parsed = parseProgress(JSON.stringify({ v: 1, progress: { ...emptyProgress(), scores, log } }));
    expect(parsed?.scores).toHaveLength(10);
    expect(parsed?.log).toHaveLength(20);
  });
});
