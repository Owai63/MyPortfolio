/* ============================================================================
   periods — turn "Nov 2024 – Present" into numbers
   ----------------------------------------------------------------------------
   Always parsed from the ENGLISH record (the Arabic one is prose), and kept to
   whole months: that is the resolution the CV states, and anything finer
   would be precision the source does not have.
   ========================================================================== */

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export interface Span {
  /** months since year 0 — `year * 12 + monthIndex` */
  start: number;
  end: number;
  ongoing: boolean;
}

const toMonth = (mon: string, year: string) =>
  Number(year) * 12 + Math.max(0, MONTHS.indexOf(mon.slice(0, 3).toLowerCase()));

export function monthNow(d = new Date()): number {
  return d.getFullYear() * 12 + d.getMonth();
}

export function parsePeriod(period: string, now = new Date()): Span | null {
  const m = period.match(
    /([A-Za-z]{3})[a-z]*\.?\s+(\d{4})\s*[–—-]\s*(?:([A-Za-z]{3})[a-z]*\.?\s+(\d{4})|(present|now|current))/i,
  );
  if (!m) return null;
  const start = toMonth(m[1], m[2]);
  const ongoing = Boolean(m[5]);
  // inclusive of the final month, so "Jul 2021 – Oct 2021" spans four months
  const end = ongoing ? monthNow(now) + 1 : toMonth(m[3], m[4]) + 1;
  return { start, end: Math.max(end, start + 1), ongoing };
}
