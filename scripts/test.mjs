/**
 * NOIR — logic test suite.
 *
 * Zero dependencies: uses Node's built-in test runner. Runs against the real
 * TypeScript sources through Node 26's native TS support (type-stripping),
 * so there is no separate compiled copy to drift out of sync.
 *
 *   npm test
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  gregorianToJalali,
  jalaliToGregorian,
  jalaliMonthLength,
  isJalaliLeapYear,
} from '../src/lib/dates/jalali.ts';
import {
  parseDateValue,
  isValidDateValue,
  toJalali,
  formatJalaliDate,
  daysUntil,
  todayValue,
  relativeDeadlineLabel,
} from '../src/lib/dates/index.ts';
import {
  sortTasks,
  dueToday,
  nearestDeadline,
  upcomingDeadlines,
  projectProgress,
  tasksForProject,
  incompleteTasks,
} from '../src/lib/tasks/taskLogic.ts';
import {
  parseTask,
  parseCourse,
  parseProject,
  parseAppData,
  repairLinks,
  defaultAppData,
} from '../src/lib/storage/validation.ts';

// ---------------------------------------------------------------------------
// Jalali calendar — cross-checked against ICU elsewhere (check-jalali.mjs);
// here we pin the round-trip and specific anchor dates.
// ---------------------------------------------------------------------------

test('jalali: 2026-10-12 -> 1405/07/20', () => {
  assert.deepEqual(
    gregorianToJalali(new Date(2026, 9, 12)),
    { year: 1405, month: 7, day: 20 },
  );
});

test('jalali: Nowruz 2026 (2026-03-21) -> 1405/01/01', () => {
  assert.deepEqual(
    gregorianToJalali(new Date(2026, 2, 21)),
    { year: 1405, month: 1, day: 1 },
  );
});

test('jalali: leap-year day 1402/12/30 -> 2024-03-20', () => {
  assert.deepEqual(
    jalaliToGregorian(1402, 12, 30),
    new Date(2024, 2, 20),
  );
});

test('jalali: month lengths (Esfand 1403 is a leap year)', () => {
  assert.equal(jalaliMonthLength(1403, 12), 30);
  assert.equal(jalaliMonthLength(1404, 12), 29);
  assert.equal(jalaliMonthLength(1405, 1), 31);
});

test('jalali: round-trip every day for 60 years', () => {
  const start = new Date(1970, 0, 1).getTime();
  const day = 86_400_000;
  let failures = 0;
  for (let i = 0; i < 365 * 60; i++) {
    const g = new Date(start + i * day);
    const j = gregorianToJalali(g);
    const back = jalaliToGregorian(j.year, j.month, j.day);
    if (back.getFullYear() !== g.getFullYear()
      || back.getMonth() !== g.getMonth()
      || back.getDate() !== g.getDate()) {
      failures++;
    }
  }
  assert.equal(failures, 0);
});

test('isJalaliLeapYear matches ICU (1395–1410)', () => {
  // Cross-checked against `Intl.DateTimeFormat('en-u-ca-persian')`:
  // a year is leap iff Esfand has 30 days, i.e. 1 Farvardin of year+1 is
  // 366 days after 1 Farvardin of year.
  const leapYears = new Set([
    1395, 1399, 1403, 1408, 1412, 1416, 1420, 1424, 1428,
  ]);
  for (let y = 1395; y <= 1430; y++) {
    assert.equal(
      isJalaliLeapYear(y),
      leapYears.has(y),
      `leap-year mismatch for ${y}`,
    );
  }
});

// ---------------------------------------------------------------------------
// DateValue — date-only values must never shift a day across UTC.
// ---------------------------------------------------------------------------

test('parseDateValue rejects garbage', () => {
  assert.equal(parseDateValue('not-a-date'), null);
  assert.equal(parseDateValue('2026/10/12'), null);
  assert.equal(parseDateValue('2026-13-01'), null);
  assert.equal(parseDateValue('2026-00-01'), null);
  assert.equal(parseDateValue('2026-02-30'), null);
  assert.equal(parseDateValue(''), null);
  assert.equal(parseDateValue(undefined), null);
  assert.equal(parseDateValue(null), null);
});

test('isValidDateValue is the boolean check', () => {
  assert.equal(isValidDateValue('2026-10-12'), true);
  assert.equal(isValidDateValue('2024-02-29'), true);
  assert.equal(isValidDateValue('2026-02-30'), false);
  assert.equal(isValidDateValue(undefined), false);
});

test('parseDateValue rejects constructor rollover', () => {
  // `new Date(2026, 12, 1)` silently rolls to next year — must not be accepted.
  assert.equal(parseDateValue('2026-12-32'), null);
  assert.equal(parseDateValue('2026-02-31'), null);
});

test('toJalali handles undefined safely', () => {
  assert.equal(toJalali(undefined), null);
  assert.equal(toJalali(null), null);
});

test('formatJalaliDate renders Persian month names and digits', () => {
  assert.equal(formatJalaliDate('2026-10-12'), '۲۰ مهر ۱۴۰۵');
});

// ---------------------------------------------------------------------------
// Deadline math
// ---------------------------------------------------------------------------

test('daysUntil counts whole local days', () => {
  const t = todayValue();
  assert.equal(daysUntil(t), 0);
  assert.equal(daysUntil(undefined), null);
});

test('relativeDeadlineLabel covers the common cases', () => {
  const t = todayValue();
  assert.equal(relativeDeadlineLabel(t), 'امروز');
});

// ---------------------------------------------------------------------------
// Task sorting & selection
// ---------------------------------------------------------------------------

const base = {
  id: 't1',
  title: 'a',
  priority: 'medium',
  status: 'incomplete',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const today = todayValue();
const yesterday = (() => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
})();

test('sortTasks: overdue first, then today, then no-deadline, complete last', () => {
  const tasks = [
    { ...base, id: 'no-dl' },
    { ...base, id: 'today', deadline: today },
    { ...base, id: 'done', status: 'complete' },
    { ...base, id: 'overdue', deadline: yesterday },
  ];
  const ids = sortTasks(tasks).map((t) => t.id);
  assert.deepEqual(ids, ['overdue', 'today', 'no-dl', 'done']);
});

test('sortTasks: high priority beats medium within a band', () => {
  const tasks = [
    { ...base, id: 'medium', priority: 'medium' },
    { ...base, id: 'high', priority: 'high' },
  ];
  assert.equal(sortTasks(tasks)[0].id, 'high');
});

test('dueToday includes overdue and today, excludes future and complete', () => {
  const tasks = [
    { ...base, id: 'overdue', deadline: yesterday },
    { ...base, id: 'today', deadline: today },
    { ...base, id: 'doneToday', deadline: today, status: 'complete' },
  ];
  const ids = dueToday(tasks).map((t) => t.id);
  assert.deepEqual(ids, ['overdue', 'today']);
});

test('upcomingDeadlines excludes overdue', () => {
  const tasks = [
    { ...base, id: 'overdue', deadline: yesterday },
    { ...base, id: 'noDeadline' },
  ];
  assert.equal(upcomingDeadlines(tasks).length, 0);
});

test('nearestDeadline ignores complete tasks', () => {
  const tasks = [
    { ...base, id: 'done', deadline: today, status: 'complete' },
    { ...base, id: 'open', deadline: today },
  ];
  assert.equal(nearestDeadline(tasks).id, 'open');
});

test('nearestDeadline is null when nothing has a deadline', () => {
  assert.equal(nearestDeadline([{ ...base }]), null);
});

// ---------------------------------------------------------------------------
// Project progress — never claims completion with no tasks
// ---------------------------------------------------------------------------

test('projectProgress: null ratio with no tasks', () => {
  assert.deepEqual(projectProgress([], 'p1'), {
    total: 0,
    completed: 0,
    ratio: null,
    percent: 0,
  });
});

test('projectProgress: counts only the project’s own tasks', () => {
  const tasks = [
    { ...base, id: 'a', projectId: 'p1', status: 'complete' },
    { ...base, id: 'b', projectId: 'p1', status: 'incomplete' },
    { ...base, id: 'c', projectId: 'p2', status: 'complete' },
  ];
  assert.deepEqual(projectProgress(tasks, 'p1'), {
    total: 2,
    completed: 1,
    ratio: 0.5,
    percent: 50,
  });
  assert.equal(tasksForProject(tasks, 'p2').length, 1);
});

// ---------------------------------------------------------------------------
// Storage validation — never trust untrusted input
// ---------------------------------------------------------------------------

test('parseTask rejects missing id/title', () => {
  assert.equal(parseTask({ id: 't1' }), null);
  assert.equal(parseTask({ title: 'x' }), null);
  assert.equal(parseTask(null), null);
  assert.equal(parseTask('string'), null);
});

test('parseTask fills defaults and drops bad fields', () => {
  const out = parseTask({
    id: 't1',
    title: '  hello  ',
    priority: 'bogus',
    status: 'bogus',
    courseId: '!!!bad!!!',
    deadline: '2026-13-40',
    description: '',
  });
  assert.equal(out.priority, 'medium');
  assert.equal(out.status, 'incomplete');
  assert.equal(out.title, 'hello');
  assert.equal(out.courseId, undefined);
  assert.equal(out.deadline, undefined);
  assert.equal(out.description, undefined);
});

test('parseCourse and parseProject reject empty titles', () => {
  assert.equal(parseCourse({ id: 'c1', title: '   ' }), null);
  assert.equal(parseProject({ id: 'p1', title: '' }), null);
});

test('defaultAppData is empty — no sample records', () => {
  const d = defaultAppData();
  assert.equal(d.tasks.length, 0);
  assert.equal(d.courses.length, 0);
  assert.equal(d.projects.length, 0);
});

test('parseAppData survives total garbage', () => {
  assert.ok(parseAppData(null));
  assert.ok(parseAppData('null'));
  assert.ok(parseAppData(42));
  assert.ok(parseAppData({ tasks: 'nope' }));
});

test('parseAppData recovers partial records', () => {
  const out = parseAppData({
    schemaVersion: 1,
    tasks: [
      { id: 't1', title: 'keep' },
      { id: 't2' }, // invalid, dropped
    ],
    courses: [],
    projects: [],
    preferences: {},
  });
  assert.equal(out.tasks.length, 1);
  assert.equal(out.tasks[0].title, 'keep');
});

test('repairLinks drops dangling course/project ids', () => {
  const repaired = repairLinks({
    schemaVersion: 1,
    tasks: [
      { ...base, id: 't1', courseId: 'ghost', projectId: 'real' },
    ],
    courses: [],
    projects: [{ id: 'real', title: 'p', createdAt: 'x', updatedAt: 'x' }],
    preferences: { confirmDestructive: true },
  });
  assert.equal(repaired.tasks[0].courseId, undefined);
  assert.equal(repaired.tasks[0].projectId, 'real');
});

test('incompleteTasks filters completed', () => {
  const tasks = [
    { ...base, id: 'a', status: 'incomplete' },
    { ...base, id: 'b', status: 'complete' },
  ];
  assert.equal(incompleteTasks(tasks).length, 1);
});
