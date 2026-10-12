import type { CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface IconProps {
  icon: LucideIcon;
  /** Pixel size; defaults to 18 for comfortable touch-adjacent density. */
  size?: number;
  className?: string;
  style?: CSSProperties;
  /** Accessible name; when omitted the icon is decorative. */
  label?: string;
}

/**
 * Thin wrapper over Lucide that defaults `stroke-width` down for a
 * cinematic, less playful line weight, and forces `aria-hidden` unless an
 * accessible label is supplied.
 */
export function Icon({ icon: Lucide, size = 18, className, style, label }: IconProps) {
  return (
    <Lucide
      size={size}
      strokeWidth={1.6}
      absoluteStrokeWidth
      className={className}
      style={style}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      focusable={false}
    />
  );
}
