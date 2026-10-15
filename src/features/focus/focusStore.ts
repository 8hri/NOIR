/**
 * NOIR — Pomodoro focus timer.
 *
 * Drift-free design: the source of truth is `endsAt`, an absolute epoch
 * timestamp. The countdown is always `endsAt - Date.now()`, so it stays
 * correct no matter how the browser throttles `setInterval` in the
 * background. The interval only repaints the UI and detects completion —
 * it never accumulates time.
 *
 * State is persisted to LocalStorage on every transition, so the countdown
 * survives navigation between screens and a full reload. On startup we
 * compare `endsAt` to `Date.now()`; if it has already passed, the interval is
 * treated as complete.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FocusMode, FocusState, ID, FocusSessionRecord } from '@/lib/models';
import { storageRead, storageWrite } from '@/lib/storage/safeStorage';

const FOCUS_KEY = 'noir.focus.v1';
const FOCUS_DURATION_MS = 25 * 60_000;
const SHORT_BREAK_MS = 5 * 60_000;

export const FOCUS_DURATIONS: Record<FocusMode, number> = {
  focus: FOCUS_DURATION_MS,
  'short-break': SHORT_BREAK_MS,
};

export const FOCUS_MODE_LABEL: Record<FocusMode, string> = {
  focus: 'جلسه تمرکز',
  'short-break': 'استراحت کوتاه',
};

export const FOCUS_MODE_ENGLISH: Record<FocusMode, string> = {
  focus: 'Focus',
  'short-break': 'Short Break',
};

interface FocusSnapshot extends FocusState {
  /** Set when an interval finished while the app was closed. */
  completedWhileAway?: boolean;
}

function defaultFocusState(): FocusSnapshot {
  return { mode: 'focus', status: 'idle', completedFocusSessions: 0, completedSessions: [] };
}

const VALID_LINK_TYPES = new Set(['course', 'project', 'task']);

function makeFocusSessionId(): ID {
  return `fs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function isFocusSessionRecord(value: unknown): value is FocusSessionRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== 'string' || !/^[\w-]{1,64}$/.test(raw.id)) return false;
  if (typeof raw.completedAt !== 'string') return false;
  if (Number.isNaN(new Date(raw.completedAt).getTime())) return false;
  if (typeof raw.durationMs !== 'number' || !Number.isFinite(raw.durationMs)) return false;
  if (raw.linkType !== undefined && !VALID_LINK_TYPES.has(raw.linkType as string)) return false;
  if (raw.linkId !== undefined && (typeof raw.linkId !== 'string' || !/^[\w-]{1,64}$/.test(raw.linkId))) {
    return false;
  }
  return true;
}

function normalizeCompletedSessions(raw: unknown): FocusSessionRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: FocusSessionRecord[] = [];
  for (const item of raw) {
    if (!isFocusSessionRecord(item)) continue;
    out.push({
      id: (item as FocusSessionRecord).id,
      completedAt: (item as FocusSessionRecord).completedAt,
      durationMs: (item as FocusSessionRecord).durationMs,
      linkType: (item as FocusSessionRecord).linkType,
      linkId: (item as FocusSessionRecord).linkId,
    });
    if (out.length >= 200) break;
  }
  return out;
}

function loadFocusState(): FocusSnapshot {
  const raw = storageRead(FOCUS_KEY);
  if (!raw) return defaultFocusState();
  try {
    return normalizeFocusState(JSON.parse(raw) as Partial<FocusSnapshot>);
  } catch {
    return defaultFocusState();
  }
}

/** Validate a loaded snapshot before trusting it. */
export function normalizeFocusState(raw: Partial<FocusSnapshot>): FocusSnapshot {
  const mode: FocusMode = raw.mode === 'short-break' ? 'short-break' : 'focus';
  const status: FocusState['status'] =
    raw.status === 'running' || raw.status === 'paused' ? raw.status : 'idle';

  const completedFocusSessions =
    typeof raw.completedFocusSessions === 'number' &&
    Number.isFinite(raw.completedFocusSessions) &&
    raw.completedFocusSessions >= 0
      ? Math.min(Math.floor(raw.completedFocusSessions), 9999)
      : 0;

  const completedSessions = normalizeCompletedSessions(raw.completedSessions);

  const state: FocusSnapshot = { mode, status, completedFocusSessions, completedSessions };

  if (
    raw.linkType === 'course' ||
    raw.linkType === 'project' ||
    raw.linkType === 'task'
  ) {
    state.linkType = raw.linkType;
  }
  if (typeof raw.linkId === 'string' && /^[\w-]{1,64}$/.test(raw.linkId)) {
    state.linkId = raw.linkId;
  }

  const now = Date.now();
  if (status === 'running') {
    const endsAt = typeof raw.endsAt === 'number' ? raw.endsAt : NaN;
    if (Number.isFinite(endsAt)) {
      if (endsAt <= now) {
        // Interval finished while the app was closed: count it and move on.
        state.status = 'idle';
        state.completedWhileAway = true;
        if (mode === 'focus') {
          state.completedFocusSessions = completedFocusSessions + 1;
          const session: FocusSessionRecord = {
            id: makeFocusSessionId(),
            completedAt: new Date(endsAt).toISOString(),
            durationMs: FOCUS_DURATION_MS,
            linkType: state.linkType,
            linkId: state.linkId,
          };
          state.completedSessions = [session, ...(state.completedSessions ?? [])].slice(0, 200);
        }
        // Completed sessions are recorded in history; the active link is no
        // longer applicable after an interval finishes.
        state.linkType = undefined;
        state.linkId = undefined;
        state.mode = mode === 'focus' ? 'short-break' : 'focus';
      } else {
        state.endsAt = endsAt;
      }
    } else {
      state.status = 'idle';
    }
  } else if (status === 'paused') {
    const remainingMs =
      typeof raw.remainingMs === 'number' ? raw.remainingMs : NaN;
    if (
      Number.isFinite(remainingMs) &&
      remainingMs > 0 &&
      remainingMs <= FOCUS_DURATION_MS * 1.5
    ) {
      state.remainingMs = remainingMs;
    } else {
      state.status = 'idle';
    }
  }

  return state;
}

function persist(state: FocusSnapshot): void {
  storageWrite(FOCUS_KEY, JSON.stringify(state));
}

function stripLink(state: FocusSnapshot): FocusSnapshot {
  if (!state.linkType && !state.linkId) return state;
  const { linkType: _t, linkId: _i, ...rest } = state;
  return rest;
}

export function completeFocusInterval(
  prev: FocusSnapshot,
  completedAt: string = new Date().toISOString(),
): FocusSnapshot {
  const wasFocus = prev.mode === 'focus';
  const next: FocusSnapshot = {
    ...stripLink(prev),
    mode: wasFocus ? 'short-break' : 'focus',
    status: 'idle',
    completedFocusSessions:
      wasFocus ? prev.completedFocusSessions + 1 : prev.completedFocusSessions,
    endsAt: undefined,
    remainingMs: undefined,
    startedAt: undefined,
  };
  if (wasFocus) {
    const session: FocusSessionRecord = {
      id: makeFocusSessionId(),
      completedAt,
      durationMs: FOCUS_DURATIONS.focus,
      linkType: prev.linkType,
      linkId: prev.linkId,
    };
    next.completedSessions = [session, ...(prev.completedSessions ?? [])].slice(
      0,
      200,
    );
  }
  return next;
}

function advance(prev: FocusSnapshot): FocusSnapshot {
  return completeFocusInterval(prev);
}

/** Reset an unfinished interval without recording a completed session. */
export function resetFocusState(prev: FocusSnapshot): FocusSnapshot {
  return {
    ...prev,
    status: 'idle',
    endsAt: undefined,
    remainingMs: undefined,
    startedAt: undefined,
  };
}

/**
 * Skip the current interval without recording it as a completed session.
 * A skip is *not* a completion: `completedFocusSessions` does not increment
 * and no `FocusSessionRecord` is created. Only an interval that genuinely
 * reaches its end fires the completion flow and earns a garden flower or
 * reward. This keeps `completedFocusSessions` a truthful count of real
 * work, which the milestone rewards depend on.
 */
export function skipFocusState(prev: FocusSnapshot): FocusSnapshot {
  const wasFocus = prev.mode === 'focus';
  return {
    ...stripLink(prev),
    mode: wasFocus ? 'short-break' : 'focus',
    status: 'idle',
    endsAt: undefined,
    remainingMs: undefined,
    startedAt: undefined,
  };
}

export interface FocusApi {
  state: FocusSnapshot;
  remainingMs: number;
  running: boolean;
  /** 0–1 progress through the current interval. */
  progress: number;
  start: (linkType?: FocusState['linkType'], linkId?: ID) => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  skip: () => void;
  setMode: (mode: FocusMode) => void;
  clearLink: () => void;
}

export function useFocusTimer(): FocusApi {
  const [state, setState] = useState<FocusSnapshot>(() => loadFocusState());
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    initialRemaining(state),
  );
  const completedRef = useRef(false);

  const duration = FOCUS_DURATIONS[state.mode];

  // Persist on every transition.
  useEffect(() => {
    persist(state);
  }, [state]);

  const complete = useCallback(() => {
    // Guard inside the updater: if the 500 ms tick fires again before React
    // flushes, `advance` would otherwise run twice and double-count the
    // session. Once advanced, status is `idle`, so the second call no-ops.
    setState((prev) => (prev.status === 'running' ? advance(prev) : prev));
    setRemainingMs(0);
    completedRef.current = true;
  }, []);

  // Single low-frequency tick: repaint + completion detection only.
  useEffect(() => {
    if (state.status !== 'running') return;
    const tick = () => {
      const left = Math.max(0, (state.endsAt ?? 0) - Date.now());
      setRemainingMs(left);
      if (left <= 0) complete();
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [state.status, state.endsAt, state.mode, complete]);

  const start = useCallback(
    (linkType?: FocusState['linkType'], linkId?: ID) => {
      completedRef.current = false;
      setState((prev) => {
        const next: FocusSnapshot = {
          ...prev,
          status: 'running',
          endsAt: Date.now() + duration,
          startedAt: Date.now(),
          remainingMs: undefined,
        };
        if (linkType && linkId) {
          next.linkType = linkType;
          next.linkId = linkId;
        }
        return next;
      });
    },
    [duration],
  );

  const pause = useCallback(() => {
    setState((prev) => {
      if (prev.status !== 'running') return prev;
      const left = Math.max(0, (prev.endsAt ?? 0) - Date.now());
      return {
        ...prev,
        status: 'paused',
        remainingMs: left,
        endsAt: undefined,
      };
    });
  }, []);

  const resume = useCallback(() => {
    setState((prev) => {
      if (prev.status !== 'paused') return prev;
      const left = prev.remainingMs ?? duration;
      return {
        ...prev,
        status: 'running',
        endsAt: Date.now() + Math.min(left, duration),
        remainingMs: undefined,
      };
    });
  }, [duration]);

  const reset = useCallback(() => {
    completedRef.current = false;
    setState((prev) => resetFocusState(prev));
    setRemainingMs(duration);
  }, [duration]);

  const skip = useCallback(() => {
    completedRef.current = false;
    setState((prev) => {
      const next = skipFocusState(prev);
      setRemainingMs(FOCUS_DURATIONS[next.mode]);
      return next;
    });
  }, []);

  const setMode = useCallback((mode: FocusMode) => {
    completedRef.current = false;
    setState((prev) => ({
      ...prev,
      mode,
      status: 'idle',
      endsAt: undefined,
      remainingMs: undefined,
      startedAt: undefined,
    }));
    setRemainingMs(FOCUS_DURATIONS[mode]);
  }, []);

  const clearLink = useCallback(() => {
    setState(stripLink);
  }, []);

  const progress = useMemo(() => {
    if (state.status === 'running' && state.endsAt) {
      return Math.min(1, Math.max(0, 1 - remainingMs / duration));
    }
    if (state.status === 'paused' && state.remainingMs) {
      return Math.min(1, Math.max(0, 1 - state.remainingMs / duration));
    }
    return 0;
  }, [state, remainingMs, duration]);

  return {
    state,
    remainingMs,
    running: state.status === 'running',
    progress,
    start,
    pause,
    resume,
    reset,
    skip,
    setMode,
    clearLink,
  };
}

function initialRemaining(state: FocusSnapshot): number {
  if (state.status === 'running' && state.endsAt) {
    return Math.max(0, state.endsAt - Date.now());
  }
  if (state.status === 'paused' && state.remainingMs) {
    return state.remainingMs;
  }
  return FOCUS_DURATIONS[state.mode];
}

/** Whether an interval finished while the app was closed (read once). */
export function consumeCompletedWhileAway(): boolean {
  const s = loadFocusState();
  if (!s.completedWhileAway) return false;
  persist({ ...s, completedWhileAway: undefined });
  return true;
}

/**
 * Selector for the bottom-nav "timer running" indicator.
 *
 * Reads storage on a slow interval rather than subscribing to the ticking
 * countdown, so the nav does not re-render twice a second.
 */
export function useFocusMeta(): { running: boolean; mode: FocusMode } {
  const [meta, setMeta] = useState(() => {
    const s = loadFocusState();
    return { running: s.status === 'running', mode: s.mode };
  });
  useEffect(() => {
    const update = () => {
      const s = loadFocusState();
      setMeta({ running: s.status === 'running', mode: s.mode });
    };
    const id = window.setInterval(update, 2000);
    return () => window.clearInterval(id);
  }, []);
  return meta;
}
