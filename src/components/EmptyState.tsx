import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Icon } from './Icon';
import classes from './EmptyState.module.css';

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  hint?: string;
  action?: ReactNode;
}

/**
 * Neutral empty state. Never fabricates tasks, counts, or progress — an empty
 * app shows an honest "nothing here yet" instead of sample records.
 */
export function EmptyState({ icon, title, hint, action }: EmptyStateProps) {
  return (
    <div className={classes.root}>
      <div className={classes.iconWrap} aria-hidden="true">
        <Icon icon={icon} size={26} className={classes.icon} />
      </div>
      <h3 className={classes.title}>{title}</h3>
      {hint ? <p className={classes.hint}>{hint}</p> : null}
      {action ? <div className={classes.action}>{action}</div> : null}
    </div>
  );
}
