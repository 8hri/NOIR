import { memo } from 'react';
import { Check, Pencil, Trash2, RotateCcw, ChevronLeft } from 'lucide-react';
import type { TaskWithRefs } from '@/lib/tasks/taskLogic';
import {
  formatJalaliShort,
  isOverdue,
  relativeDeadlineLabel,
} from '@/lib/dates';
import { PriorityBadge } from './PriorityBadge';
import { IconButton } from './IconButton';
import classes from './TaskRow.module.css';

export interface TaskRowProps {
  task: TaskWithRefs;
  onToggle: (id: string) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onOpen?: (id: string) => void;
  /** Hide the context chips, used on the dashboard's compact list. */
  compact?: boolean;
}

function TaskRowImpl({
  task,
  onToggle,
  onEdit,
  onDelete,
  onOpen,
  compact = false,
}: TaskRowProps) {
  const done = task.status === 'complete';
  const overdue = !done && isOverdue(task.deadline);
  const hasDeadline = Boolean(task.deadline);

  const context = [task.course?.title, task.project?.title].filter(
    (s): s is string => Boolean(s),
  );

  const root = [
    classes.row,
    done ? classes.done : '',
    overdue ? classes.overdue : '',
  ]
    .filter(Boolean)
    .join(' ');

  const toggleLabel = done ? 'بازگرداندن کار' : 'انجام شدن کار';

  return (
    <li className={root}>
      <IconButton
        icon={done ? RotateCcw : Check}
        label={toggleLabel}
        variant={done ? 'subtle' : 'accent'}
        className={`${classes.toggle} ${done ? classes.toggleDone : ''}`}
        onClick={() => onToggle(task.id)}
      />

      <div className={classes.body}>
        <button
          type="button"
          className={classes.titleButton}
          onClick={() => onOpen?.(task.id)}
        >
          <span className={`${classes.title} clamp-2`}>{task.title}</span>
          {onOpen ? (
            <ChevronLeft className={classes.chevron} size={16} strokeWidth={1.8} aria-hidden="true" />
          ) : null}
        </button>

        {!compact || context.length || hasDeadline ? (
          <div className={classes.meta}>
            {context.length ? (
              <span className={`${classes.chip} ${classes.chipSource}`}>
                {context.join(' · ')}
              </span>
            ) : null}
            {hasDeadline ? (
              <span
                className={`${classes.chip} ${overdue ? classes.chipOverdue : ''}`}
              >
                <span className="numeric">{formatJalaliShort(task.deadline)}</span>
                <span className={classes.chipSep}>·</span>
                <span>{relativeDeadlineLabel(task.deadline)}</span>
              </span>
            ) : null}
            <PriorityBadge priority={task.priority} withLabel={false} />
          </div>
        ) : null}

        {task.description && !compact ? (
          <p className={`${classes.description} clamp-2`}>{task.description}</p>
        ) : null}
      </div>

      <div className={classes.actions}>
        {onEdit ? (
          <IconButton
            icon={Pencil}
            label="ویرایش کار"
            variant="ghost"
            size="sm"
            onClick={() => onEdit(task.id)}
          />
        ) : null}
        {onDelete ? (
          <IconButton
            icon={Trash2}
            label="حذف کار"
            variant="ghost"
            size="sm"
            onClick={() => onDelete(task.id)}
          />
        ) : null}
      </div>
    </li>
  );
}

export const TaskRow = memo(TaskRowImpl);
