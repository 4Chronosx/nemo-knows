const pad = (value: number) => String(value).padStart(2, '0');

/**
 * The calendar day a moment falls on, as "2026-11-29", in the phone's own timezone. The daily
 * scan count resets when this changes, so it resets at local midnight and not at UTC midnight.
 *
 * `utcOffsetMinutes` is minutes behind UTC, as `Date.getTimezoneOffset()` reports it (Manila,
 * UTC+8, is -480). It defaults to the phone's offset at that moment, so a daylight saving
 * change is handled. Passing one in is for tests, which must not depend on the machine's zone.
 */
export function localDayKey(at: Date, utcOffsetMinutes: number = at.getTimezoneOffset()): string {
  // Shift the instant by the offset, then read the "UTC" fields: they now hold the local clock.
  const local = new Date(at.getTime() - utcOffsetMinutes * 60_000);
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
}
