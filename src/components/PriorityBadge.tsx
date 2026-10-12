import type { Priority } from '@/lib/models';
import classes from './PriorityBadge.module.css';

export interface PriorityBadgeProps {
  priority: Priority;
  /** `false` renders only the dot, for dense rows. */
  withLabel?: boolean;
}

const LABELS: Record<Priority, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'زیاد',
};

const classFor: Record<Priority, string> = {
  low: classes.low,
  medium: classes.medium,
  high: classes.high,
};

export function PriorityBadge({ priority, withLabel = true }: PriorityBadgeProps) {
  return (
    <span
      className={`${classes.badge} ${withLabel ? '' : classes.dotOnly} ${classFor[priority]}`}
    >
      <span className={classes.dot} aria-hidden="true" />
      {withLabel ? (
        <span className={classes.text}>{LABELS[priority]}</span>
      ) : (
        <span className={classes.srLabel}>{`اولویت ${LABELS[priority]}`}</span>
      )}
    </span>
  );
}
