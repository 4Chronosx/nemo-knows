import { formatScanDate } from './scan-date';

// Dates are built in local time, so these hold in any timezone.
const now = new Date(2026, 10, 29, 15, 0); // 29 Nov 2026, 3pm
const at = (...args: [number, number, number, number?, number?]) =>
  new Date(...args).toISOString();

describe('formatScanDate', () => {
  it('says Today for any time earlier today', () => {
    expect(formatScanDate(at(2026, 10, 29, 9, 30), now)).toBe('Today');
    expect(formatScanDate(at(2026, 10, 29, 0, 0), now)).toBe('Today');
  });

  it('says Yesterday for any time yesterday', () => {
    expect(formatScanDate(at(2026, 10, 28, 23, 59), now)).toBe('Yesterday');
    expect(formatScanDate(at(2026, 10, 28, 0, 0), now)).toBe('Yesterday');
  });

  it('gives day and month for earlier dates this year', () => {
    expect(formatScanDate(at(2026, 10, 27), now)).toBe('27 Nov');
    expect(formatScanDate(at(2026, 0, 3), now)).toBe('3 Jan');
  });

  it('adds the year for dates in another year', () => {
    expect(formatScanDate(at(2025, 11, 31), now)).toBe('31 Dec 2025');
  });

  it('is Yesterday across a year boundary', () => {
    expect(formatScanDate(at(2025, 11, 31, 12), new Date(2026, 0, 1, 8))).toBe('Yesterday');
  });

  it('shows a full date for a time in the future, rather than guessing', () => {
    expect(formatScanDate(at(2026, 10, 30, 9), now)).toBe('30 Nov');
    expect(formatScanDate(at(2027, 0, 5), now)).toBe('5 Jan 2027');
  });

  it('gives nothing for text that is not a date', () => {
    expect(formatScanDate('not a date', now)).toBe('');
    expect(formatScanDate('', now)).toBe('');
  });
});
