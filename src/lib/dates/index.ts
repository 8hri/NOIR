/**
 * NOIR — Date helpers.
 *
 * Conventions enforced here:
 *  - Date-only values are `YYYY-MM-DD` strings in the *local* calendar.
 *    They are parsed with `new Date(y, m-1, d)` (local midnight), NEVER
 *    `new Date('YYYY-MM-DD')` which parses as UTC and shifts a day west of
 *    UTC+00:00. That is the classic off-by-one bug this file exists to avoid.
 *  - Timestamps are ISO-8601 UTC strings.
 */

import type { DateValue } from '@/lib/models';
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS,
  gregorianToJalali,
  type JalaliDate,
} from './jalali';

/** Local calendar date as `YYYY-MM-DD`, zero-padded. */
export function toDateValue(date: Date): DateValue {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayValue(): DateValue {
  return toDateValue(new Date());
}

/**
 * Parse a `YYYY-MM-DD` value as a local-midnight `Date`.
 *
 * Returns `null` for anything malformed or out of range. Deliberately
 * strict: no partial formats, no time components, no timezone offsets.
 */
export function parseDateValue(value: string | undefined | null): Date | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(value);
  if (!match) return null;

  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;

  // Construct local midnight and verify the constructor did not roll over
  // (e.g. 31 April → 1 May).
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date;
}

export function isValidDateValue(value: string | undefined | null): boolean {
  return parseDateValue(value) !== null;
}

/** Jalali fields for a local calendar date. */
export function toJalali(value: DateValue | undefined | null): JalaliDate | null {
  const date = parseDateValue(value);
  if (!date) return null;
  return gregorianToJalali(date);
}

function faDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
}

/**
 * Jalali day/month/year numerals in Persian digits, e.g. `۱۲ مهر ۱۴۰۵`.
 * Uses Eastern Arabic numerals, as expected in Persian UIs.
 */
export function formatJalaliDate(value: DateValue | undefined | null): string {
  const j = toJalali(value);
  if (!j) return '—';
  return `${faDigits(j.day)} ${JALALI_MONTHS[j.month - 1]} ${faDigits(j.year)}`;
}

/** Compact form without the year: `۱۲ مهر`. */
export function formatJalaliShort(value: DateValue | undefined | null): string {
  const j = toJalali(value);
  if (!j) return '—';
  return `${faDigits(j.day)} ${JALALI_MONTHS[j.month - 1]}`;
}

/** Weekday name for a date value. */
export function jalaliWeekday(value: DateValue | undefined | null): string {
  const date = parseDateValue(value);
  if (!date) return '';
  return JALALI_WEEKDAYS[date.getDay()]!;
}

/** Native `<input type="date">` value in canonical `YYYY-MM-DD` form. */
export function toDateInputValue(value: DateValue | undefined | null): string {
  // Native `<input type="date">` expects and returns `YYYY-MM-DD`, which is
  // already our canonical `DateValue` form. Do NOT reformat it: any other
  // shape is rejected by the browser and silently blanks the field, which
  // previously made every deadline disappear on save.
  if (!isValidDateValue(value)) return '';
  return value!;
}

/** `<input type="date">` (`yyyy-mm-dd`) → our `DateValue`, validated. */
export function fromDateInputValue(value: string | undefined | null): DateValue | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const candidate = `${match[1]}-${match[2]}-${match[3]}`;
  return isValidDateValue(candidate) ? candidate : null;
}

// ---------------------------------------------------------------------------
// Relative deadlines
// ---------------------------------------------------------------------------

export interface RelativeDeadline {
  kind: 'overdue' | 'today' | 'tomorrow' | 'soon' | 'future';
  /** Whole days from today; negative is in the past. */
  diffDays: number;
}

/** Whole-day difference between a deadline and today. */
export function daysUntil(value: DateValue | undefined | null): number | null {
  const date = parseDateValue(value);
  if (!date) return null;
  const now = new Date();
  const a = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86_400_000);
}

export function relativeDeadline(
  value: DateValue | undefined | null,
): RelativeDeadline | null {
  const diff = daysUntil(value);
  if (diff === null) return null;
  if (diff < 0) return { kind: 'overdue', diffDays: diff };
  if (diff === 0) return { kind: 'today', diffDays: 0 };
  if (diff === 1) return { kind: 'tomorrow', diffDays: 1 };
  if (diff <= 6) return { kind: 'soon', diffDays: diff };
  return { kind: 'future', diffDays: diff };
}

export function isOverdue(value: DateValue | undefined | null): boolean {
  const diff = daysUntil(value);
  return diff !== null && diff < 0;
}

export function isToday(value: DateValue | undefined | null): boolean {
  const diff = daysUntil(value);
  return diff === 0;
}

/** Persian relative label with correct plural forms: `دیروز`، `امروز`، `۳ روز دیگر`. */
export function relativeDeadlineLabel(
  value: DateValue | undefined | null,
): string {
  const rel = relativeDeadline(value);
  if (!rel) return '';
  const abs = Math.abs(rel.diffDays);
  switch (rel.kind) {
    case 'overdue':
      if (abs === 1) return 'دیروزی';
      return `${faDigits(abs)} روز پیش`;
    case 'today':
      return 'امروز';
    case 'tomorrow':
      return 'فردا';
    case 'soon':
    case 'future':
      return `${faDigits(abs)} روز دیگر`;
  }
}

// ---------------------------------------------------------------------------
// Timestamps
// ---------------------------------------------------------------------------

export function nowISO(): string {
  return new Date().toISOString();
}

export function formatTimestamp(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return formatJalaliDate(toDateValue(d));
}
