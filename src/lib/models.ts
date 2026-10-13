/**
 * NOIR — Domain models.
 *
 * These are pure data shapes; no presentation or storage concerns live here.
 * Timestamps are ISO-8601 UTC strings; date-only values use our own
 * `DateValue` (see @/lib/dates) to avoid UTC off-by-one conversions.
 */

export type ID = string;
export type ISODateString = string;
/** Local calendar date in `YYYY-MM-DD` form (no timezone semantics). */
export type DateValue = string;

export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'incomplete' | 'complete';

export interface Task {
  id: ID;
  title: string;
  description?: string;
  /** Local calendar date (`YYYY-MM-DD`), optional. */
  deadline?: DateValue;
  priority: Priority;
  status: TaskStatus;
  courseId?: ID;
  projectId?: ID;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Course {
  id: ID;
  title: string;
  instructor?: string;
  note?: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Project {
  id: ID;
  title: string;
  description?: string;
  deadline?: DateValue;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export type FocusMode = 'focus' | 'short-break';

/** A persisted record of one completed Pomodoro interval. */
export interface FocusSessionRecord {
  id: ID;
  /** When the interval finished (ISO-8601 UTC). */
  completedAt: ISODateString;
  /** Nominal duration of the completed interval, in ms. */
  durationMs: number;
  /** Optional association captured at completion time. */
  linkType?: 'course' | 'project' | 'task';
  linkId?: ID;
}

export interface FocusState {
  mode: FocusMode;
  status: 'running' | 'paused' | 'idle';
  /** Epoch ms when the current interval ends (drift-free source of truth). */
  endsAt?: number;
  /** Remaining ms captured at pause time. */
  remainingMs?: number;
  /** Epoch ms the interval started, for elapsed accounting. */
  startedAt?: number;
  /** Number of completed focus sessions since the app was installed. */
  completedFocusSessions: number;
  /** Completed focus-session history (newest first), where recorded. */
  completedSessions?: FocusSessionRecord[];
  /** Optional association: exactly one of these is set at a time. */
  linkType?: 'course' | 'project' | 'task';
  linkId?: ID;
  /** Schema/legacy marker for stored timer snapshots. */
  version?: number;
}

/** UI preferences persisted across sessions. */
export interface Preferences {
  /** Confirm before destructive operations. */
  confirmDestructive: boolean;
}

export interface AppData {
  schemaVersion: number;
  tasks: Task[];
  courses: Course[];
  projects: Project[];
  preferences: Preferences;
}
