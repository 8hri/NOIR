import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Timer as TimerIcon,
  Trash2,
} from 'lucide-react';
import type { AppData, ID } from '@/lib/models';
import { formatTimestamp } from '@/lib/dates';
import {
  FOCUS_DURATIONS,
  FOCUS_MODE_ENGLISH,
  FOCUS_MODE_LABEL,
  useFocusTimer,
} from './focusStore';
import { Growth } from './Growth';
import { useDataClear } from '@/features/settings/useDataClear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/Toast';
import classes from './Focus.module.css';

export interface FocusProps {
  data: AppData;
}

type LinkKind = 'course' | 'project' | 'task';

const LINK_LABELS: Record<LinkKind, string> = {
  course: 'درس',
  project: 'پروژه',
  task: 'کار',
};

const RADIUS = 96;

export function Focus({ data }: FocusProps) {
  const timer = useFocusTimer();
  const toast = useToast();
  const [linkKind, setLinkKind] = useState<LinkKind>('task');
  const [linkId, setLinkId] = useState<ID>('');

  const { state, remainingMs, running } = timer;
  const duration = FOCUS_DURATIONS[state.mode];

  // While running, the countdown is derived from the absolute `endsAt`
  // timestamp, so it is correct whatever the throttled interval did.
  const displayed = running
    ? Math.max(0, remainingMs)
    : (state.remainingMs ?? duration);

  // Completion announcement: the store flips to `idle` and clears `endsAt`
  // exactly once when an interval finishes, so we compare against the last
  // interval identity we saw running.
  const lastRunning = useRef<{ mode: string; endsAt: number } | null>(null);
  useEffect(() => {
    if (running && state.endsAt) {
      lastRunning.current = { mode: state.mode, endsAt: state.endsAt };
      return;
    }
    const prev = lastRunning.current;
    if (prev && !state.endsAt) {
      lastRunning.current = null;
      const wasFocus = prev.mode === 'focus';
      toast.show(
        wasFocus
          ? 'جلسهٔ تمرکز تمام شد. زمان استراحت کوتاه است.'
          : 'استراحت تمام شد. آمادهٔ جلسهٔ تمرکز بعدی هستید.',
        { tone: 'success', duration: 5000 },
      );
    }
  }, [running, state.endsAt, state.mode, toast]);

  const linkOptions = useMemo(() => {
    const options: Array<{ kind: LinkKind; id: ID; label: string }> = [];
    data.courses.forEach((c) =>
      options.push({ kind: 'course', id: c.id, label: c.title }),
    );
    data.projects.forEach((p) =>
      options.push({ kind: 'project', id: p.id, label: p.title }),
    );
    data.tasks.slice(0, 40).forEach((t) =>
      options.push({ kind: 'task', id: t.id, label: t.title }),
    );
    return options;
  }, [data.courses, data.projects, data.tasks]);

  const handleStart = () => {
    timer.start(linkId ? linkKind : undefined, linkId || undefined);
  };

  const handleSkip = () => {
    const finishingMode = state.mode;
    timer.skip();
    const wasFocus = finishingMode === 'focus';
    toast.show(
      wasFocus
        ? 'جلسهٔ تمرکز رد شد. زمان استراحت کوتاه است.'
        : 'استراحت رد شد. آمادهٔ جلسهٔ بعدی هستید.',
      { tone: 'info', duration: 3200 },
    );
  };

  const percent = Math.min(
    100,
    Math.max(0, Math.round(((duration - displayed) / duration) * 100)),
  );
  const circumference = 2 * Math.PI * RADIUS;
  const dashOffset = circumference * (1 - percent / 100);

  // The plant grows only through a *focus* interval; after a focus completes
  // (mode flips to short-break) it holds in full bloom. A break with no
  // completed session stays a dormant seed.
  const growth =
    state.mode === 'focus'
      ? timer.progress
      : state.completedFocusSessions > 0
        ? 1
        : 0;

  const resolveLinkName = (
    linkType: LinkKind | undefined,
    linkId: ID | undefined,
  ): string | null => {
    if (!linkType || !linkId) return null;
    if (linkType === 'course') {
      return data.courses.find((c) => c.id === linkId)?.title ?? null;
    }
    if (linkType === 'project') {
      return data.projects.find((p) => p.id === linkId)?.title ?? null;
    }
    if (linkType === 'task') {
      return data.tasks.find((t) => t.id === linkId)?.title ?? null;
    }
    return null;
  };

  const activeLinkName = resolveLinkName(state.linkType, state.linkId);
  const activeLinkDeleted = Boolean(state.linkType && state.linkId && !activeLinkName);

  return (
    <div className={classes.page}>
      <header className={classes.header}>
        <h1 className={classes.title}>تمرکز</h1>
        <p className={classes.subtitle}>
          <span className="lat">Focus</span> — روش پومودورو
        </p>
      </header>

      <Card padding="default" className={classes.timerCard}>
        <div className={classes.modeSwitch} role="tablist" aria-label="حالت تایمر">
          {(['focus', 'short-break'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={state.mode === mode}
              className={`${classes.modeButton} ${state.mode === mode ? classes.modeActive : ''}`}
              onClick={() => timer.setMode(mode)}
            >
              <span>{FOCUS_MODE_LABEL[mode]}</span>
              <span className={`${classes.modeEnglish} lat`}>
                {FOCUS_MODE_ENGLISH[mode]}
              </span>
            </button>
          ))}
        </div>

        <div className={classes.dial}>
          <svg
            className={classes.ring}
            viewBox="0 0 220 220"
            role="progressbar"
            aria-valuenow={Math.round(displayed / 1000)}
            aria-valuemin={0}
            aria-valuemax={Math.round(duration / 1000)}
            aria-label="زمان باقی‌مانده"
          >
            <circle
              className={classes.ringTrack}
              cx="110"
              cy="110"
              r={RADIUS}
              fill="none"
            />
            <circle
              className={classes.ringFill}
              cx="110"
              cy="110"
              r={RADIUS}
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 110 110)"
            />
          </svg>
          <div className={classes.dialContent}>
            <span className={classes.modePill}>
              {running ? (
                <span className={classes.liveDot} aria-hidden="true" />
              ) : null}
              {FOCUS_MODE_LABEL[state.mode]}
            </span>
            <span className={`${classes.countdown} numeric`}>
              {formatCountdown(displayed)}
            </span>
            <span className={classes.dialHint}>
              {state.status === 'paused'
                ? 'متوقف شد'
                : running
                  ? 'در حال اجرا'
                  : 'آمادهٔ شروع'}
            </span>
          </div>
        </div>

        <div className={classes.controls}>
          {running ? (
            <Button
              variant="secondary"
              size="lg"
              block
              icon={Pause}
              iconPosition="start"
              onClick={timer.pause}
            >
              توقف
            </Button>
          ) : state.status === 'paused' ? (
            <Button
              variant="primary"
              size="lg"
              block
              icon={Play}
              iconPosition="start"
              onClick={timer.resume}
            >
              ادامه
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              block
              icon={Play}
              iconPosition="start"
              onClick={handleStart}
            >
              شروع جلسه
            </Button>
          )}

          <div className={classes.secondaryControls}>
            <Button
              variant="ghost"
              icon={RotateCcw}
              iconPosition="start"
              onClick={timer.reset}
              disabled={state.status === 'idle'}
            >
              بازنشانی
            </Button>
            <Button
              variant="ghost"
              icon={SkipForward}
              iconPosition="start"
              onClick={handleSkip}
            >
              رد کردن
            </Button>
          </div>
        </div>
      </Card>

      <Card padding="default" className={classes.growthCard}>
        <p className={classes.growthLabel}>
          <span className="lat">Garden</span> — رشد با تمرکز
        </p>
        <Growth progress={growth} completedSessions={state.completedFocusSessions} />
      </Card>

      <Card padding="default" className={classes.linkCard}>
        <h2 className={classes.linkTitle}>اتصال به (اختیاری)</h2>
        <p className={classes.linkHint}>
          جلسهٔ تمرکز را به یک درس، پروژه یا کار متصل کنید.
        </p>
        <div className={classes.linkRow}>
          <select
            className={classes.select}
            value={linkKind}
            aria-label="نوع مورد"
            onChange={(e) => {
              setLinkKind(e.target.value as LinkKind);
              setLinkId('');
            }}
          >
            {(Object.keys(LINK_LABELS) as LinkKind[]).map((kind) => (
              <option key={kind} value={kind}>
                {LINK_LABELS[kind]}
              </option>
            ))}
          </select>
          <select
            className={classes.select}
            value={linkId}
            aria-label="مورد انتخابی"
            disabled={linkOptions.filter((o) => o.kind === linkKind).length === 0}
            onChange={(e) => setLinkId(e.target.value)}
          >
            <option value="">بدون اتصال</option>
            {linkOptions
              .filter((o) => o.kind === linkKind)
              .map((o) => (
                <option key={`${o.kind}:${o.id}`} value={o.id}>
                  {o.label}
                </option>
              ))}
          </select>
        </div>
        {activeLinkName ? (
          <p className={classes.activeLink}>
            <TimerIcon size={13} strokeWidth={1.8} aria-hidden="true" />
            <span>
              فوکوس روی «{activeLinkName}» در حال اجرا است.
            </span>
          </p>
        ) : activeLinkDeleted ? (
          <p className={classes.activeLink}>
            <TimerIcon size={13} strokeWidth={1.8} aria-hidden="true" />
            <span>پیوند حذف شده</span>
          </p>
        ) : (
          <p className={classes.activeLink}>
            <TimerIcon size={13} strokeWidth={1.8} aria-hidden="true" />
            <span>فوکوس عمومی (بدون پیوند)</span>
          </p>
        )}
      </Card>

      {timer.state.completedSessions && timer.state.completedSessions.length > 0 ? (
        <Card padding="default" className={classes.statCard}>
          <h2 className={classes.statLabel}>پومودوروهای تکمیل شده</h2>
          <ul>
            {timer.state.completedSessions.slice(0, 10).map((s) => (
              <li key={s.id}>
                <span>{resolveLinkName(s.linkType, s.linkId) ?? (s.linkId ? 'پیوند حذف شده' : 'فوکوس عمومی')}</span>
                <span className="numeric"> — {formatTimestamp(s.completedAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}


      <Card padding="compact" className={classes.statCard}>
        <div className={classes.statRow}>
          <span className={classes.statLabel}>جلسه‌های تمرکز کامل‌شده</span>
          <span className={`${classes.statValue} numeric`}>
            {state.completedFocusSessions}
          </span>
        </div>
        <p className={classes.statNote}>
          هر جلسهٔ تمرکز ۲۵ دقیقه و استراحت کوتاه ۵ دقیقه است.
        </p>
      </Card>

      <DataManagement />
    </div>
  );
}

function DataManagement() {
  const clear = useDataClear();
  return (
    <>
      <Card padding="default" className={classes.dataCard}>
        <h2 className={classes.dataTitle}>داده‌ها</h2>
        <p className={classes.dataHint}>
          تمام کارها، درس‌ها و پروژه‌ها فقط روی همین دستگاه ذخیره می‌شوند و به
          جایی هم‌گام نمی‌شوند.
        </p>
        <Button variant="danger" block icon={Trash2} onClick={clear.request}>
          پاک کردن همهٔ داده‌ها
        </Button>
      </Card>

      <ConfirmDialog
        open={clear.confirmOpen}
        title="پاک کردن همهٔ داده‌ها"
        confirmLabel="پاک کردن همه چیز"
        onCancel={clear.cancel}
        onConfirm={clear.confirm}
        message={
          <>
            تمام کارها، درس‌ها و پروژه‌های شما برای همیشه پاک می‌شوند و قابل
            بازگردانی نیستند.
            <br />
            این کار داده‌های ذخیره‌شده روی همین دستگاه را حذف می‌کند.
          </>
        }
      />
    </>
  );
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
