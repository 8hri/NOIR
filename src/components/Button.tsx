import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { forwardRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from './Icon';
import classes from './Button.module.css';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'subtle';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconPosition?: 'start' | 'end';
  /** Stretch to fill the available inline width. */
  block?: boolean;
  children?: ReactNode;
}

const variantClass: Record<ButtonVariant, string> = {
  primary: classes.primary,
  secondary: classes.secondary,
  ghost: classes.ghost,
  danger: classes.danger,
  subtle: classes.subtle,
};

const sizeClass: Record<ButtonSize, string> = {
  sm: classes.sm,
  md: classes.md,
  lg: classes.lg,
};

/**
 * Primary interactive control. Min height is 44px on `md`/`lg` to satisfy the
 * iPhone touch-target requirement; `sm` is used only for low-risk secondary
 * actions inside dense rows.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = 'secondary',
      size = 'md',
      icon: IconCmp,
      iconPosition = 'end',
      block = false,
      className,
      children,
      type = 'button',
      ...rest
    },
    ref,
  ) {
    const root = [
      classes.button,
      variantClass[variant],
      sizeClass[size],
      block ? classes.block : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ');

    const icon = IconCmp ? (
      <Icon icon={IconCmp} size={size === 'sm' ? 16 : 18} className={classes.icon} />
    ) : null;

    return (
      <button ref={ref} type={type} className={root} {...rest}>
        {icon && iconPosition === 'start' ? icon : null}
        {children ? <span className={classes.label}>{children}</span> : null}
        {icon && iconPosition === 'end' ? icon : null}
      </button>
    );
  },
);
