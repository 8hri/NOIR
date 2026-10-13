/**
 * NOIR — Typed data-access layer.
 *
 * The only module allowed to touch LocalStorage for application data.
 * Components consume `useAppData()`; nothing reads or writes keys directly.
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  AppData,
  Course,
  ID,
  Preferences,
  Project,
  Task,
} from '@/lib/models';
import { nowISO, isValidDateValue } from '@/lib/dates';
import { storageRead, storageRemove, storageWrite } from './safeStorage';
import {
  CURRENT_SCHEMA_VERSION,
  defaultAppData,
  parseAppData,
  repairLinks,
} from './validation';

const DATA_KEY = 'noir.data.v1';

// ---------------------------------------------------------------------------
// Input types
// ---------------------------------------------------------------------------

export interface TaskInput {
  title: string;
  description?: string;
  deadline?: string;
  priority: Task['priority'];
  courseId?: ID;
  projectId?: ID;
}

export interface CourseInput {
  title: string;
  instructor?: string;
  note?: string;
}

export interface ProjectInput {
  title: string;
  description?: string;
  deadline?: string;
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

export function loadAppData(): AppData {
  const raw = storageRead(DATA_KEY);
  if (raw === null) return defaultAppData();

  let parsed: AppData;
  try {
    parsed = parseAppData(JSON.parse(raw));
  } catch {
    // Corrupt JSON: reset to a safe empty state rather than crash.
    return defaultAppData();
  }

  parsed = migrate(parsed);
  parsed = repairLinks(parsed);
  return parsed;
}

/**
 * Migration strategy: bump `CURRENT_SCHEMA_VERSION` and add a case here.
 * v0 means unknown/legacy; validated collections are kept and we never
 * invent records the user did not create.
 */
function migrate(data: AppData): AppData {
  return { ...data, schemaVersion: CURRENT_SCHEMA_VERSION };
}

function persist(data: AppData): void {
  storageWrite(DATA_KEY, JSON.stringify(data));
}

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

let counter = 0;

export function createId(prefix: string): ID {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export interface AppDataStore {
  data: AppData;
  loaded: boolean;
  addTask: (input: TaskInput) => Task;
  updateTask: (id: ID, patch: TaskInput) => void;
  toggleTask: (id: ID) => void;
  deleteTask: (id: ID) => void;
  addCourse: (input: CourseInput) => Course;
  updateCourse: (id: ID, patch: CourseInput) => void;
  deleteCourse: (id: ID) => void;
  addProject: (input: ProjectInput) => Project;
  updateProject: (id: ID, patch: ProjectInput) => void;
  deleteProject: (id: ID) => void;
  setPreferences: (patch: Partial<Preferences>) => void;
  clearAllData: () => void;
}

/**
 * React binding for the data layer.
 *
 * State lives in a single `AppData` object. React 19 batches updates, so one
 * user action produces one state change and one persistence write.
 */
export function useAppData(): AppDataStore {
  const [data, setData] = useState<AppData | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Load once on mount.
  useEffect(() => {
    setData(loadAppData());
    setLoaded(true);
  }, []);

  // Persist whenever data changes (skipping the initial null state).
  useEffect(() => {
    if (data) persist(data);
  }, [data]);

  const addTask = useCallback(
    (input: TaskInput): Task => {
      const stamp = nowISO();
      const task: Task = {
        id: createId('t'),
        title: input.title.trim(),
        priority: input.priority,
        status: 'incomplete',
        createdAt: stamp,
        updatedAt: stamp,
      };
      applyOptional(task, 'description', input.description);
      if (input.deadline && isValidDateValue(input.deadline)) {
        task.deadline = input.deadline.trim();
      }
      applyOptional(task, 'courseId', input.courseId);
      applyOptional(task, 'projectId', input.projectId);

      setData((prev) =>
        prev ? { ...prev, tasks: [task, ...prev.tasks] } : prev,
      );
      return task;
    },
    [],
  );

  const updateTask = useCallback((id: ID, patch: TaskInput) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? applyTaskPatch(t, patch) : t,
        ),
      };
    });
  }, []);

  const toggleTask = useCallback((id: ID) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                status: t.status === 'complete' ? 'incomplete' : 'complete',
                updatedAt: nowISO(),
              }
            : t,
        ),
      };
    });
  }, []);

  const deleteTask = useCallback((id: ID) => {
    setData((prev) =>
      prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== id) } : prev,
    );
  }, []);

  const addCourse = useCallback((input: CourseInput): Course => {
    const stamp = nowISO();
    const course: Course = {
      id: createId('c'),
      title: input.title.trim(),
      createdAt: stamp,
      updatedAt: stamp,
    };
    applyOptional(course, 'instructor', input.instructor);
    applyOptional(course, 'note', input.note);

    setData((prev) =>
      prev ? { ...prev, courses: [course, ...prev.courses] } : prev,
    );
    return course;
  }, []);

  const updateCourse = useCallback((id: ID, patch: CourseInput) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        courses: prev.courses.map((c) =>
          c.id === id
            ? { ...c, ...cleanCoursePatch(patch), updatedAt: nowISO() }
            : c,
        ),
      };
    });
  }, []);

  const deleteCourse = useCallback((id: ID) => {
    setData((prev) => {
      if (!prev) return prev;
      // Detach tasks from the deleted course; never delete the tasks.
      const tasks = prev.tasks.map((t) =>
        t.courseId === id ? stripCourseLink(t) : t,
      );
      return {
        ...prev,
        courses: prev.courses.filter((c) => c.id !== id),
        tasks,
      };
    });
  }, []);

  const addProject = useCallback((input: ProjectInput): Project => {
    const stamp = nowISO();
    const project: Project = {
      id: createId('p'),
      title: input.title.trim(),
      createdAt: stamp,
      updatedAt: stamp,
    };
    applyOptional(project, 'description', input.description);
    if (input.deadline && isValidDateValue(input.deadline)) {
      project.deadline = input.deadline.trim();
    }

    setData((prev) =>
      prev ? { ...prev, projects: [project, ...prev.projects] } : prev,
    );
    return project;
  }, []);

  const updateProject = useCallback((id: ID, patch: ProjectInput) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id
            ? { ...p, ...cleanProjectPatch(patch), updatedAt: nowISO() }
            : p,
        ),
      };
    });
  }, []);

  const deleteProject = useCallback((id: ID) => {
    setData((prev) => {
      if (!prev) return prev;
      // Detach tasks from the deleted project; never delete the tasks.
      const tasks = prev.tasks.map((t) =>
        t.projectId === id ? stripProjectLink(t) : t,
      );
      return {
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
        tasks,
      };
    });
  }, []);

  const setPreferences = useCallback((patch: Partial<Preferences>) => {
    setData((prev) =>
      prev
        ? { ...prev, preferences: { ...prev.preferences, ...patch } }
        : prev,
    );
  }, []);

  const clearAllData = useCallback(() => {
    storageRemove(DATA_KEY);
    setData(defaultAppData());
  }, []);

  return {
    data: data ?? defaultAppData(),
    loaded,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    addCourse,
    updateCourse,
    deleteCourse,
    addProject,
    updateProject,
    deleteProject,
    setPreferences,
    clearAllData,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function applyOptional<T, K extends string>(
  target: T,
  key: K,
  value: string | undefined,
): void {
  const trimmed = value?.trim();
  if (trimmed) (target as unknown as Record<string, string>)[key] = trimmed;
}

/**
 * Detach a task from a course/project without deleting the task itself.
 * Returns a copy so callers keep referential transparency on unchanged rows.
 */
function stripCourseLink(task: Task): Task {
  const next: Task = { ...task };
  delete next.courseId;
  return next;
}

function stripProjectLink(task: Task): Task {
  const next: Task = { ...task };
  delete next.projectId;
  return next;
}

export function cleanTaskPatch(patch: TaskInput): Partial<Task> {
  const out: Partial<Task> = {
    title: patch.title.trim(),
    priority: patch.priority,
  };
  // Empty/missing values explicitly clear the optional field instead of
  // silently retaining the previous value.
  out.description = patch.description?.trim() || undefined;
  out.deadline =
    patch.deadline && isValidDateValue(patch.deadline)
      ? patch.deadline.trim()
      : undefined;
  out.courseId = patch.courseId?.trim() || undefined;
  out.projectId = patch.projectId?.trim() || undefined;
  return out;
}

export function applyTaskPatch(
  task: Task,
  patch: TaskInput,
  stamp: string = nowISO(),
): Task {
  return { ...task, ...cleanTaskPatch(patch), updatedAt: stamp };
}

function cleanCoursePatch(patch: CourseInput): Partial<Course> {
  const out: Partial<Course> = { title: patch.title.trim() };
  out.instructor = patch.instructor?.trim() || undefined;
  out.note = patch.note?.trim() || undefined;
  return out;
}

function cleanProjectPatch(patch: ProjectInput): Partial<Project> {
  const out: Partial<Project> = { title: patch.title.trim() };
  out.description = patch.description?.trim() || undefined;
  out.deadline =
    patch.deadline && isValidDateValue(patch.deadline)
      ? patch.deadline.trim()
      : undefined;
  return out;
}
