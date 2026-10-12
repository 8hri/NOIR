/**
 * NOIR — Stored-data validation.
 *
 * Nothing read from LocalStorage is trusted. Each record is checked field by
 * field; malformed records are dropped rather than crashing the app.
 */

import type {
  AppData,
  Course,
  Preferences,
  Priority,
  Project,
  Task,
  TaskStatus,
} from '@/lib/models';
import { isValidDateValue } from '@/lib/dates';

const PRIORITIES = new Set(['low', 'medium', 'high']);
const STATUSES = new Set(['incomplete', 'complete']);
const ID_RE = /^[\w-]{1,64}$/;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asTrimmedString(value: unknown): string | undefined {
  const s = asString(value);
  return s === undefined ? undefined : s.trim();
}

function asId(value: unknown): string | undefined {
  const s = asString(value);
  return s && ID_RE.test(s) ? s : undefined;
}

function asOptionalDate(value: unknown): string | undefined {
  const s = asString(value);
  return s && isValidDateValue(s) ? s : undefined;
}

function asTimestamp(value: unknown): string | undefined {
  const s = asString(value);
  if (!s) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : s;
}

function asPriority(value: unknown): Priority | undefined {
  const s = asString(value);
  return s && PRIORITIES.has(s) ? (s as Priority) : undefined;
}

function asStatus(value: unknown): TaskStatus | undefined {
  const s = asString(value);
  return s && STATUSES.has(s) ? (s as TaskStatus) : undefined;
}

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export function parseTask(raw: unknown): Task | null {
  if (!isObject(raw)) return null;
  const id = asId(raw.id);
  const title = asTrimmedString(raw.title);
  if (!id || !title) return null;

  const task: Task = {
    id,
    title,
    priority: asPriority(raw.priority) ?? 'medium',
    status: asStatus(raw.status) ?? 'incomplete',
    createdAt: asTimestamp(raw.createdAt) ?? new Date(0).toISOString(),
    updatedAt: asTimestamp(raw.updatedAt) ?? new Date(0).toISOString(),
  };

  const description = asTrimmedString(raw.description);
  if (description) task.description = description;
  const deadline = asOptionalDate(raw.deadline);
  if (deadline) task.deadline = deadline;
  const courseId = asId(raw.courseId);
  if (courseId) task.courseId = courseId;
  const projectId = asId(raw.projectId);
  if (projectId) task.projectId = projectId;

  return task;
}

export function parseCourse(raw: unknown): Course | null {
  if (!isObject(raw)) return null;
  const id = asId(raw.id);
  const title = asTrimmedString(raw.title);
  if (!id || !title) return null;

  const course: Course = {
    id,
    title,
    createdAt: asTimestamp(raw.createdAt) ?? new Date(0).toISOString(),
    updatedAt: asTimestamp(raw.updatedAt) ?? new Date(0).toISOString(),
  };

  const instructor = asTrimmedString(raw.instructor);
  if (instructor) course.instructor = instructor;
  const note = asTrimmedString(raw.note);
  if (note) course.note = note;

  return course;
}

export function parseProject(raw: unknown): Project | null {
  if (!isObject(raw)) return null;
  const id = asId(raw.id);
  const title = asTrimmedString(raw.title);
  if (!id || !title) return null;

  const project: Project = {
    id,
    title,
    createdAt: asTimestamp(raw.createdAt) ?? new Date(0).toISOString(),
    updatedAt: asTimestamp(raw.updatedAt) ?? new Date(0).toISOString(),
  };

  const description = asTrimmedString(raw.description);
  if (description) project.description = description;
  const deadline = asOptionalDate(raw.deadline);
  if (deadline) project.deadline = deadline;

  return project;
}

export function parsePreferences(raw: unknown): Preferences {
  const fallback: Preferences = { confirmDestructive: true };
  if (!isObject(raw)) return fallback;
  return {
    confirmDestructive:
      typeof raw.confirmDestructive === 'boolean'
        ? raw.confirmDestructive
        : fallback.confirmDestructive,
  };
}

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

/** Empty-but-valid state for first-time users. Contains no sample records. */
export function defaultAppData(): AppData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    tasks: [],
    courses: [],
    projects: [],
    preferences: { confirmDestructive: true },
  };
}

export const CURRENT_SCHEMA_VERSION = 1;

/** Legacy `false` marker also reads as empty, so old bad data never loops. */
export function isEmptyPayload(raw: unknown): boolean {
  return raw === null || raw === undefined || raw === false;
}

export function parseAppData(raw: unknown): AppData {
  if (isEmptyPayload(raw)) return defaultAppData();
  if (!isObject(raw)) return defaultAppData();

  const schemaVersion =
    typeof raw.schemaVersion === 'number' && raw.schemaVersion > 0
      ? raw.schemaVersion
      : 0;

  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks.map(parseTask).filter((t): t is Task => t !== null)
    : [];
  const courses = Array.isArray(raw.courses)
    ? raw.courses.map(parseCourse).filter((c): c is Course => c !== null)
    : [];
  const projects = Array.isArray(raw.projects)
    ? raw.projects.map(parseProject).filter((p): p is Project => p !== null)
    : [];

  return {
    schemaVersion,
    tasks,
    courses,
    projects,
    preferences: parsePreferences(raw.preferences),
  };
}

/**
 * Repair referential integrity after loading: drop links to courses/projects
 * that no longer exist (e.g. a course was deleted in an older buggy session).
 */
export function repairLinks(data: AppData): AppData {
  const courseIds = new Set(data.courses.map((c) => c.id));
  const projectIds = new Set(data.projects.map((p) => p.id));

  let changed = false;
  const tasks = data.tasks.map((t) => {
    let next = t;
    if (t.courseId && !courseIds.has(t.courseId)) {
      const { courseId: _drop, ...rest } = t;
      next = rest;
      changed = true;
    }
    if (next.projectId && !projectIds.has(next.projectId)) {
      const { projectId: _drop, ...rest } = next;
      next = rest;
      changed = true;
    }
    return next;
  });

  return changed ? { ...data, tasks } : data;
}
