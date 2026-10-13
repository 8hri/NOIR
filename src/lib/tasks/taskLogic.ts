/**
 * NOIR — Task selection and sorting.
 *
 * Sort order (spec): overdue incomplete first, then upcoming deadlines, then
 * tasks without deadlines. Completed tasks stay accessible but never dominate.
 */

import type { Course, ID, Project, Task } from '@/lib/models';
import { daysUntil, isToday } from '@/lib/dates';

export interface TaskContext {
  course?: Course;
  project?: Project;
}

export interface TaskWithRefs extends Task {
  course?: Course;
  project?: Project;
}

export function attachRefs(
  tasks: Task[],
  courses: Course[],
  projects: Project[],
): TaskWithRefs[] {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  return tasks.map((t) => ({
    ...t,
    course: t.courseId ? courseMap.get(t.courseId) : undefined,
    project: t.projectId ? projectMap.get(t.projectId) : undefined,
  }));
}

const PRIORITY_RANK: Record<Task['priority'], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/**
 * Rank a task for sorting. Lower sorts first.
 *
 * 0–999: incomplete tasks (overdue → today → upcoming → no deadline)
 * 1000+: complete tasks (same internal order)
 */
function sortRank(task: Task): number {
  const base = task.status === 'complete' ? 1000 : 0;
  const diff = daysUntil(task.deadline);
  if (diff === null) return base + 500;
  if (diff < 0) return base + 0 + Math.min(999, -diff) * 0.001;
  if (diff === 0) return base + 100;
  return base + 200 + Math.min(299, diff) * 0.001;
}

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const rankA = sortRank(a);
    const rankB = sortRank(b);
    if (rankA !== rankB) return rankA - rankB;
    if (a.priority !== b.priority) {
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    }
    // Stable tie-break: most recently updated first.
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function sortTasksWithRefs(tasks: TaskWithRefs[]): TaskWithRefs[] {
  return [...tasks].sort((a, b) => {
    const rankA = sortRank(a);
    const rankB = sortRank(b);
    if (rankA !== rankB) return rankA - rankB;
    if (a.priority !== b.priority) {
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

export function incompleteTasks(tasks: Task[]): Task[] {
  return tasks.filter((t) => t.status === 'incomplete');
}

export function completedTasks(tasks: Task[]): Task[] {
  return tasks.filter((t) => t.status === 'complete');
}

/** Tasks due today or overdue and still incomplete — the dashboard headline. */
export function dueToday(tasks: Task[]): Task[] {
  return incompleteTasks(tasks).filter((t) => {
    const diff = daysUntil(t.deadline);
    return diff !== null && diff <= 0;
  });
}

export function tasksForCourse(tasks: Task[], courseId: ID): Task[] {
  return tasks.filter((t) => t.courseId === courseId);
}

export function tasksForProject(tasks: Task[], projectId: ID): Task[] {
  return tasks.filter((t) => t.projectId === projectId);
}

/** Nearest future or today deadline among incomplete tasks. */
export function nearestDeadline(tasks: Task[]): Task | null {
  const candidates = incompleteTasks(tasks).filter((t) => {
    const diff = daysUntil(t.deadline);
    return diff !== null;
  });
  if (candidates.length === 0) return null;
  return candidates.reduce((nearest, t) => {
    const a = daysUntil(nearest.deadline) ?? Number.POSITIVE_INFINITY;
    const b = daysUntil(t.deadline) ?? Number.POSITIVE_INFINITY;
    return b < a ? t : nearest;
  });
}

/** Upcoming deadlines (strictly after today), excluding overdue and today
 *  items, which are already surfaced in the "today" view. */
export function upcomingDeadlines(
  tasks: Task[],
  limit = 4,
): TaskWithRefs[] {
  return incompleteTasks(tasks)
    .filter((t) => {
      const diff = daysUntil(t.deadline);
      return diff !== null && diff > 0;
    })
    .sort((a, b) => {
      const aDiff = daysUntil(a.deadline) ?? 0;
      const bDiff = daysUntil(b.deadline) ?? 0;
      return aDiff - bDiff;
    })
    .slice(0, limit);
}

export function isDueToday(task: Task): boolean {
  return task.status === 'incomplete' && isToday(task.deadline);
}

export interface ProjectProgress {
  total: number;
  completed: number;
  /** 0–1; `null` when there are no tasks (neutral empty state). */
  ratio: number | null;
  percent: number;
}

export function projectProgress(tasks: Task[], projectId: ID): ProjectProgress {
  const scoped = tasksForProject(tasks, projectId);
  if (scoped.length === 0) {
    return { total: 0, completed: 0, ratio: null, percent: 0 };
  }
  const completed = completedTasks(scoped).length;
  const ratio = completed / scoped.length;
  return {
    total: scoped.length,
    completed,
    ratio,
    percent: Math.round(ratio * 100),
  };
}
