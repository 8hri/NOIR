import classes from './Progress.module.css';

export interface ProgressProps {
  /** 0–1; `null` renders the neutral "no tasks" state. */
  value: number | null;
  /** Show the numeric percentage inside the track when there is work. */
  showValue?: boolean;
}

/** Slim cinematic progress bar. Deterministic, never animated for show. */
export function Progress({ value, showValue = false }: ProgressProps) {
  const hasWork = value !== null;
  const pct = hasWork ? Math.round(Math.min(1, Math.max(0, value!)) * 100) : 0;

  return (
    <div
      className={classes.track}
      role={hasWork ? 'progressbar' : undefined}
      aria-valuenow={hasWork ? pct : undefined}
      aria-valuemin={hasWork ? 0 : undefined}
      aria-valuemax={hasWork ? 100 : undefined}
      aria-label={hasWork ? 'پیشرفت پروژه' : undefined}
    >
      <div
        className={classes.fill}
        style={hasWork ? { width: `${pct}%` } : undefined}
        data-empty={!hasWork || undefined}
      />
      {showValue && hasWork ? (
        <span className={`${classes.value} numeric`}>{pct}%</span>
      ) : null}
    </div>
  );
}
