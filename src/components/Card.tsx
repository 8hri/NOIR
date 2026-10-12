import type { ElementType, HTMLAttributes, ReactNode } from 'react';
import classes from './Card.module.css';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** Adds padding; `flush` is for lists whose rows manage their own padding. */
  padding?: 'default' | 'flush' | 'compact';
  interactive?: boolean;
  as?: 'div' | 'section' | 'article' | 'aside' | 'ul' | 'ol' | 'li';
  children?: ReactNode;
}

const paddingClass = {
  default: classes.pad,
  flush: classes.flush,
  compact: classes.compact,
} as const;

export function Card({
  padding = 'default',
  interactive = false,
  as = 'div',
  className,
  children,
  ...rest
}: CardProps) {
  const root = [
    classes.card,
    paddingClass[padding],
    interactive ? classes.interactive : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const Tag = as as ElementType;

  return (
    <Tag className={root} {...rest}>
      {children}
    </Tag>
  );
}
