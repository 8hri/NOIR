/**
 * NOIR — Jalali (Persian Solar / Hijri Shamsi) calendar conversion.
 *
 * Uses the widely used integer algorithm from the "jsource/jalalali" family
 * (derived from work by Reza Shams and Kazimierz Borkowski's arithmetic
 * approximation of the Iranian calendar). It is accurate across the
 * 1900–2100 range this app will ever display.
 *
 * `gregorianToJalali` is the authoritative direction. `jalaliToGregorian`
 * is derived from it by a bounded search, so the pair is guaranteed to round
 *-trip. Both operate on *local-time* calendar fields, never UTC, which is
 * what keeps `YYYY-MM-DD` deadline values from shifting a day.
 */

export interface JalaliDate {
  year: number;
  /** 1–12 */
  month: number;
  /** 1–31 */
  day: number;
}

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const JALALI_WEEKDAYS = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
  'شنبه',
] as const;

/** Days in a Jalali month; `month` is 1-based. */
export function jalaliMonthLength(year: number, month: number): number {
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  return isJalaliLeapYear(year) ? 30 : 29;
}

/**
 * Whether Esfand of `year` has 30 days.
 *
 * Derived from the conversion (which is ICU-validated), not from a cycle
 * table — the old 53-year table disagreed with the year length implied by
 * `gregorianToJalali` for 19 of 50 consecutive years.
 *
 * Safe to call from `jalaliMonthLength`: the Nowruz search and the
 * day-of-year sum only touch months 1–11, so there is no recursion.
 */
export function isJalaliLeapYear(year: number): boolean {
  const nowruz = jalaliToGregorian(year, 1, 1);
  const nextNowruz = jalaliToGregorian(year + 1, 1, 1);
  const days = Math.round((nextNowruz.getTime() - nowruz.getTime()) / 86_400_000);
  return days === 366;
}

function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

const G_CUMULATIVE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

/**
 * Convert a Gregorian date (local calendar fields) to Jalali.
 * Accepts a `Date` or explicit components; always reads local time.
 */
export function gregorianToJalali(input: Date): JalaliDate;
export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate;
export function gregorianToJalali(
  ...args: [Date] | [number, number, number]
): JalaliDate {
  const [gy, gm, gd] =
    args.length === 1
      ? [args[0].getFullYear(), args[0].getMonth() + 1, args[0].getDate()]
      : args;

  let jy = gy <= 1600 ? 0 : 979;
  const gYear = gy - (gy <= 1600 ? 621 : 1600);
  const gYear2 = gm > 2 ? gYear + 1 : gYear;

  let days =
    365 * gYear +
    Math.floor((gYear2 + 3) / 4) -
    Math.floor((gYear2 + 99) / 100) +
    Math.floor((gYear2 + 399) / 400) -
    80 +
    gd +
    G_CUMULATIVE[gm - 1]!;

  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;

  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }

  const month = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const day = 1 + (days < 186 ? days % 31 : (days - 186) % 30);

  return { year: jy, month, day };
}

/**
 * Convert a Jalali date to a Gregorian `Date` at local midnight.
 *
 * Derived from `gregorianToJalali` by locating 1 Farvardin of the year and
 * advancing by the day-of-year, so the two functions always round-trip
 * regardless of leap-year arithmetic.
 */
export function jalaliToGregorian(year: number, month: number, day: number): Date {
  const gYear = year + 621;
  // Nowruz (1 Farvardin) falls between 19 and 22 March; bracket it.
  const start = new Date(gYear, 2, 19);
  const end = new Date(gYear, 2, 23);

  let newYear = start;
  for (let d = start; d <= end; d.setDate(d.getDate() + 1)) {
    if (gregorianToJalali(d).year === year) {
      newYear = new Date(d);
      break;
    }
  }

  let dayOfYear = day;
  for (let m = 1; m < month; m++) {
    dayOfYear += jalaliMonthLength(year, m);
  }

  const result = new Date(newYear);
  result.setDate(result.getDate() + dayOfYear - 1);
  return result;
}

/** Day-of-year within the Jalali year (1-based). */
export function jalaliDayOfYear(year: number, month: number, day: number): number {
  let total = day;
  for (let m = 1; m < month; m++) total += jalaliMonthLength(year, m);
  return total;
}

export { isGregorianLeapYear };
