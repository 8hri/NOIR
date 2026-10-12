import type { ButtonHTMLAttributes } from 'react';
import { forwardRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';
import classes from './IconButton.module.css';

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  icon: LucideIcon;
  /** Accessible name — required; these buttons have no visible text. */
  label: string;
  variant?: 'default' | 'ghost' | 'danger' | 'accent' | 'subtle';
  size?: 'sm' | 'md';
}

const variantClass = {
  default: classes.default,
  ghost: classes.ghost,
  danger: classes.danger,
  accent: classes.accent,
  subtle: classes.subtle,
} as const;

/**
 * Icon-only button. Enforces an accessible name and a 44×44 hit area via the
 * CSS `padding-box`/`content-box` split — the visual glyph stays small while
 * the touch target stays large.
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    { icon, label, variant = 'default', size = 'md', className, type = 'button', ...rest },
    ref,
  ) {
    const root = [
      classes.button,
      variantClass[variant],
      size === 'sm' ? classes.sm : classes.md,
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <button
        ref={ref}
        type={type}
        className={root}
        aria-label={label}
        title={label}
        {...rest}
      >
        <Icon icon={icon} size={size === 'sm' ? 17 : 20} />
      </button>
    );
  },
);
