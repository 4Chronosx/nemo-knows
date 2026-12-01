import { localDayKey } from './scan-day';

// A real instant, 29 Nov 2026 at 20:30 UTC. Which calendar day it is depends on where you are.
const instant = new Date('2026-11-29T20:30:00Z');

// The offsets are in minutes behind UTC, the way Date.getTimezoneOffset() reports them, so
// Manila (UTC+8) is -480. Passing them in keeps these tests the same in any timezone.
describe('localDayKey', () => {
  it('uses the calendar day where the phone is, not the UTC day', () => {
    // Manila (UTC+8) is already past midnight, so it is 30 Nov there.
    expect(localDayKey(instant, -8 * 60)).toBe('2026-11-30');
    // London (UTC+0) and New York (UTC-5) are still on 29 Nov.
    expect(localDayKey(instant, 0)).toBe('2026-11-29');
    expect(localDayKey(instant, 5 * 60)).toBe('2026-11-29');
  });

  it('rolls over at local midnight to the second', () => {
    // Manila midnight is 16:00 UTC the day before.
    expect(localDayKey(new Date('2026-11-29T15:59:59Z'), -8 * 60)).toBe('2026-11-29');
    expect(localDayKey(new Date('2026-11-29T16:00:00Z'), -8 * 60)).toBe('2026-11-30');
  });

  it('can be earlier than the UTC day, west of Greenwich', () => {
    // 01:00 UTC on 30 Nov is still the evening of 29 Nov in New York and Los Angeles.
    const late = new Date('2026-11-30T01:00:00Z');
    expect(localDayKey(late, 5 * 60)).toBe('2026-11-29');
    expect(localDayKey(late, 8 * 60)).toBe('2026-11-29');
  });

  it('handles half-hour and far-east offsets', () => {
    // India is UTC+5:30, and Auckland in summer is UTC+13.
    expect(localDayKey(new Date('2026-11-29T18:29:00Z'), -330)).toBe('2026-11-29');
    expect(localDayKey(new Date('2026-11-29T18:30:00Z'), -330)).toBe('2026-11-30');
    expect(localDayKey(new Date('2026-11-29T11:00:00Z'), -13 * 60)).toBe('2026-11-30');
  });

  it('crosses month and year boundaries', () => {
    expect(localDayKey(new Date('2026-12-31T20:00:00Z'), -8 * 60)).toBe('2027-01-01');
    expect(localDayKey(new Date('2026-02-28T20:00:00Z'), -8 * 60)).toBe('2026-03-01');
  });

  it('defaults to the timezone of the phone', () => {
    // Built from local parts, so these hold in any timezone the tests run in.
    expect(localDayKey(new Date(2026, 10, 29, 23, 59, 59))).toBe('2026-11-29');
    expect(localDayKey(new Date(2026, 10, 30, 0, 0, 0))).toBe('2026-11-30');
    expect(localDayKey(new Date(2026, 0, 5, 12))).toBe('2026-01-05');
  });
});
