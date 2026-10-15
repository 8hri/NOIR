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
  toDateInputValue,
  fromDateInputValue,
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
import { applyTaskPatch } from '../src/lib/storage/appDataStore.ts';
import {
  normalizeFocusState,
  completeFocusInterval,
  resetFocusState,
  skipFocusState,
} from '../src/features/focus/focusStore.ts';
import {
  plantReveals,
  growthStage,
  stageLabel,
  gardenCounts,
  unlockedRewards,
  nextMilestone,
  REWARD_MILESTONES,
} from '../src/lib/growth.ts';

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

function shiftDate(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}


// ---------------------------------------------------------------------------
// Bug-fix regression checks
// ---------------------------------------------------------------------------

test('toDateInputValue keeps native YYYY-MM-DD form', () => {
  assert.equal(toDateInputValue('2026-10-13'), '2026-10-13');
  assert.equal(toDateInputValue(undefined), '');
  assert.equal(fromDateInputValue('2026-10-13'), '2026-10-13');
});

test('upcomingDeadlines is strictly future (no today, no overdue)', () => {
  const today = todayValue();
  const yesterday = shiftDate(-3);
  const tomorrow = shiftDate(1);
  const tasks = [
    { ...base, id: 'overdue', deadline: yesterday },
    { ...base, id: 'today', deadline: today },
    { ...base, id: 'future', deadline: tomorrow },
  ];
  assert.deepEqual(upcomingDeadlines(tasks, 10).map((t) => t.id), ['future']);
});

test('completeFocusInterval records a completed Pomodoro with its link', () => {
  const next = completeFocusInterval(
    {
      mode: 'focus',
      status: 'running',
      endsAt: 1,
      completedFocusSessions: 2,
      linkType: 'course',
      linkId: 'c_1',
      completedSessions: [],
    },
    '2026-10-13T00:00:00.000Z',
  );
  assert.equal(next.completedFocusSessions, 3);
  assert.equal(next.completedSessions.length, 1);
  assert.equal(next.completedSessions[0].linkType, 'course');
  assert.equal(next.completedSessions[0].linkId, 'c_1');
  assert.equal(next.linkType, undefined);
  assert.equal(next.linkId, undefined);
  assert.equal(next.mode, 'short-break');
  assert.equal(next.status, 'idle');
});

test('completeFocusInterval on a break does not record a session', () => {
  const next = completeFocusInterval({
    mode: 'short-break',
    status: 'running',
    endsAt: 1,
    completedFocusSessions: 2,
    completedSessions: [],
  });
  assert.equal(next.completedFocusSessions, 2);
  assert.equal((next.completedSessions || []).length, 0);
});

test('normalizeFocusState safely migrates legacy focus state', () => {
  const raw = {
    mode: 'focus',
    status: 'running',
    endsAt: Date.now() + 100000,
    completedFocusSessions: 4,
    linkType: 'project',
    linkId: 'p_42',
  };
  const state = normalizeFocusState(raw);
  assert.equal(state.linkType, 'project');
  assert.equal(state.linkId, 'p_42');
  assert.equal((state.completedSessions || []).length, 0);
});

test('normalizeFocusState records an away-completed session with its link', () => {
  const raw = {
    mode: 'focus',
    status: 'running',
    endsAt: Date.now() - 1000,
    completedFocusSessions: 1,
    linkType: 'task',
    linkId: 't_9',
    completedSessions: [],
  };
  const state = normalizeFocusState(raw);
  assert.equal(state.completedFocusSessions, 2);
  assert.equal((state.completedSessions || []).length, 1);
  assert.equal(state.completedSessions[0].linkType, 'task');
  assert.equal(state.completedSessions[0].linkId, 't_9');
});

test('normalizeFocusState drops malformed history entries', () => {
  const raw = {
    mode: 'focus',
    status: 'idle',
    completedFocusSessions: 0,
    completedSessions: [{ bad: true }, { id: 'x', completedAt: '2026-10-13T00:00:00.000Z', durationMs: 1000 }],
  };
  const state = normalizeFocusState(raw);
  assert.equal((state.completedSessions || []).length, 1);
  assert.equal(state.completedSessions[0].id, 'x');
});


test('applyTaskPatch clears deadline and associations when omitted', () => {
  const task = {
    ...base,
    id: 'e1',
    deadline: '2026-10-10',
    courseId: 'c1',
    projectId: 'p1',
    description: 'old',
  };
  const next = applyTaskPatch(task, { title: 'e1', priority: 'high' }, '2026-10-13T00:00:00.000Z');
  assert.equal(next.deadline, undefined);
  assert.equal(next.courseId, undefined);
  assert.equal(next.projectId, undefined);
  assert.equal(next.description, undefined);
  assert.equal(next.priority, 'high');
  assert.equal(next.updatedAt, '2026-10-13T00:00:00.000Z');
});

test('applyTaskPatch keeps a valid deadline and drops an invalid one', () => {
  const task = { ...base, id: 'e2', deadline: '2026-10-10' };
  const kept = applyTaskPatch(task, { title: 'e2', priority: 'medium', deadline: '2026-10-14' });
  assert.equal(kept.deadline, '2026-10-14');
  const dropped = applyTaskPatch(task, { title: 'e2', priority: 'medium', deadline: '2026-13-40' });
  assert.equal(dropped.deadline, undefined);
});

test('parseAppData preserves a valid deadline across a storage round-trip', () => {
  const out = parseAppData({
    schemaVersion: 1,
    tasks: [{ ...base, id: 't1', deadline: '2026-10-14' }],
    courses: [],
    projects: [],
    preferences: {},
  });
  assert.equal(out.tasks[0].deadline, '2026-10-14');
});


test('resetFocusState does not create a completed Pomodoro record', () => {
  const next = resetFocusState({
    mode: 'focus',
    status: 'running',
    endsAt: Date.now() + 1000,
    completedFocusSessions: 5,
    linkType: 'course',
    linkId: 'c_1',
    completedSessions: [],
  });
  assert.equal(next.status, 'idle');
  assert.equal(next.completedFocusSessions, 5);
  assert.equal((next.completedSessions || []).length, 0);
});

test('skipFocusState while running does not count a completed focus', () => {
  const next = skipFocusState({
    mode: 'focus',
    status: 'running',
    endsAt: Date.now() + 1000,
    completedFocusSessions: 5,
    linkType: 'course',
    linkId: 'c_1',
    completedSessions: [],
  });
  // Navigation still advances to the break.
  assert.equal(next.mode, 'short-break');
  assert.equal(next.status, 'idle');
  // ...but no completion is recorded.
  assert.equal(next.completedFocusSessions, 5);
  assert.equal((next.completedSessions || []).length, 0);
  assert.equal(next.endsAt, undefined);
  assert.equal(next.remainingMs, undefined);
  assert.equal(next.linkType, undefined);
  assert.equal(next.linkId, undefined);
});

test('skipFocusState while idle does not count as a completion', () => {
  const next = skipFocusState({
    mode: 'focus',
    status: 'idle',
    completedFocusSessions: 3,
    completedSessions: [],
  });
  assert.equal(next.completedFocusSessions, 3);
  assert.equal((next.completedSessions || []).length, 0);
  assert.equal(next.status, 'idle');
});

test('skipping a break advances to focus without counting', () => {
  const next = skipFocusState({
    mode: 'short-break',
    status: 'running',
    endsAt: Date.now() + 1000,
    completedFocusSessions: 4,
    completedSessions: [],
  });
  assert.equal(next.mode, 'focus');
  assert.equal(next.completedFocusSessions, 4);
  assert.equal((next.completedSessions || []).length, 0);
});

test('skipFocusState never adds or removes an existing history record', () => {
  const before = [
    { id: 'fs_a', completedAt: '2026-01-01T00:00:00.000Z', durationMs: 1500000 },
  ];
  const next = skipFocusState({
    mode: 'focus',
    status: 'running',
    endsAt: Date.now() + 1,
    completedFocusSessions: 1,
    completedSessions: before,
  });
  assert.equal(next.completedFocusSessions, 1);
  assert.equal((next.completedSessions || []).length, 1);
  assert.equal((next.completedSessions || [])[0].id, 'fs_a');
});

// ---------------------------------------------------------------------------
// Growth plant — deterministic mapping of focus progress to plant reveals.
// ---------------------------------------------------------------------------

test('growth: everything is asleep at progress 0', () => {
  const r = plantReveals(0);
  assert.equal(r.stem, 0);
  assert.equal(r.leafLeft, 0);
  assert.equal(r.leafRight, 0);
  assert.equal(r.bud, 0);
  assert.equal(r.bloom, 0);
});

test('growth: full bloom happens exactly at progress 1', () => {
  const r = plantReveals(1);
  assert.equal(r.stem, 1);
  assert.equal(r.bloom, 1);
  assert.equal(r.bud, 1);
});

test('growth: reveal windows are monotonic (later parts appear later)', () => {
  const at0 = plantReveals(0.7);
  assert.ok(at0.stem >= at0.leafLeft);
  assert.ok(at0.leafLeft >= at0.leafRight);
  assert.ok(at0.leafRight >= at0.bud);
  assert.ok(at0.bud >= at0.bloom);
});

test('growth: progress is clamped outside [0,1]', () => {
  assert.equal(plantReveals(-0.5).stem, 0);
  assert.equal(plantReveals(2).bloom, 1);
});

test('growth: stage labels follow progress', () => {
  assert.equal(growthStage(0), 'seed');
  assert.equal(growthStage(0.4), 'rising');
  assert.equal(growthStage(0.7), 'bud');
  assert.equal(growthStage(1), 'bloom');
  assert.ok(stageLabel(1).length > 0);
});

test('growth: garden caps flowers and reports the remainder', () => {
  assert.deepEqual(gardenCounts(0), { full: 0, plus: 0 });
  assert.deepEqual(gardenCounts(3), { full: 3, plus: 0 });
  assert.deepEqual(gardenCounts(8), { full: 8, plus: 0 });
  assert.deepEqual(gardenCounts(20), { full: 8, plus: 12 });
});

// ---------------------------------------------------------------------------
// Growth stage boundaries — label should match the visual reveal windows.
// ---------------------------------------------------------------------------

test('growth: stage label matches the visual reveal boundaries', () => {
  assert.equal(growthStage(0.0), 'seed');
  assert.equal(growthStage(0.049), 'seed');
  assert.equal(growthStage(0.05), 'sprout');
  assert.equal(growthStage(0.39), 'sprout');
  assert.equal(growthStage(0.4), 'rising');
  assert.equal(growthStage(0.639), 'rising');
  assert.equal(growthStage(0.64), 'bud');
  assert.equal(growthStage(0.839), 'bud');
  assert.equal(growthStage(0.84), 'bloom');
  assert.equal(growthStage(1), 'bloom');
});

// ---------------------------------------------------------------------------
// Milestone rewards — pure, deterministic, monotonic derivation.
// ---------------------------------------------------------------------------

test('rewards: nothing unlocked before the first threshold', () => {
  assert.deepEqual(unlockedRewards(0), []);
  assert.deepEqual(unlockedRewards(9), []);
});

test('rewards: each reward unlocks exactly at its threshold', () => {
  assert.deepEqual(unlockedRewards(10), ['golden-bloom']);
  assert.deepEqual(unlockedRewards(14), ['golden-bloom']);
  assert.deepEqual(unlockedRewards(15), ['golden-bloom', 'violet-bloom']);
  assert.deepEqual(unlockedRewards(24), ['golden-bloom', 'violet-bloom']);
  assert.deepEqual(unlockedRewards(25), [
    'golden-bloom',
    'violet-bloom',
    'focus-tree',
  ]);
  assert.deepEqual(unlockedRewards(49), [
    'golden-bloom',
    'violet-bloom',
    'focus-tree',
  ]);
  assert.deepEqual(unlockedRewards(50), [
    'golden-bloom',
    'violet-bloom',
    'focus-tree',
    'golden-garden',
  ]);
});

test('rewards: monotonic — a reward is never lost as sessions grow', () => {
  let prev = [];
  for (let n = 0; n <= 60; n++) {
    const now = unlockedRewards(n);
    for (const id of prev) {
      assert.ok(now.includes(id), `reward ${id} lost at ${n}`);
    }
    prev = now;
  }
});

test('rewards: deterministic and stable above the maximum', () => {
  assert.deepEqual(unlockedRewards(60), unlockedRewards(50));
  assert.deepEqual(unlockedRewards(9999), unlockedRewards(50));
});

test('rewards: negative/NaN/invalid counts clamp safely and never unlock', () => {
  assert.deepEqual(unlockedRewards(-5), []);
  assert.deepEqual(unlockedRewards(-1), []);
  assert.deepEqual(unlockedRewards(Number.NaN), []);
  // Fractional counts floor to a whole session below the threshold.
  assert.deepEqual(unlockedRewards(9.9), []);
  assert.deepEqual(unlockedRewards(10.9), ['golden-bloom']);
  // +Infinity means "everything unlocked".
  assert.deepEqual(unlockedRewards(Number.POSITIVE_INFINITY), unlockedRewards(50));
});

test('rewards: nextMilestone returns the nearest unearned target', () => {
  assert.deepEqual(nextMilestone(0), {
    amount: 10,
    id: 'golden-bloom',
    label: 'گل طلایی',
    remaining: 10,
  });
  assert.deepEqual(nextMilestone(9), {
    amount: 10,
    id: 'golden-bloom',
    label: 'گل طلایی',
    remaining: 1,
  });
  assert.deepEqual(nextMilestone(15), {
    amount: 25,
    id: 'focus-tree',
    label: 'درختچهٔ تمرکز',
    remaining: 10,
  });
  assert.deepEqual(nextMilestone(49), {
    amount: 50,
    id: 'golden-garden',
    label: 'باغ زرین',
    remaining: 1,
  });
  assert.equal(nextMilestone(50), null);
  assert.equal(nextMilestone(500), null);
});

test('rewards: milestone table is ascending and unique', () => {
  const amounts = REWARD_MILESTONES.map((m) => m.amount);
  for (let i = 1; i < amounts.length; i++) {
    assert.ok(amounts[i] > amounts[i - 1]);
  }
  assert.equal(new Set(amounts).size, amounts.length);
  assert.equal(
    new Set(REWARD_MILESTONES.map((m) => m.id)).size,
    REWARD_MILESTONES.length,
  );
});
