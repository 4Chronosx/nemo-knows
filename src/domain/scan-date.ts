const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A short, friendly date for the History list: "Today", "Yesterday", "27 Nov", or
 * "31 Dec 2025" for another year. Works in local time, and does not depend on the
 * device's locale, because the app is English only. Gives '' for text that isn't a date.
 */
export function formatScanDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();

  const time = date.getTime();
  if (time >= startOfToday && time < startOfTomorrow) return 'Today';
  if (time >= startOfYesterday && time < startOfToday) return 'Yesterday';

  const day = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? day : `${day} ${date.getFullYear()}`;
}
