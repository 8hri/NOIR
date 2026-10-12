import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';
import classes from './Sheet.module.css';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Footer is pinned above the keyboard so the primary action stays visible. */
  footer?: ReactNode;
  /** Submit handler; turns the sheet into a `<form>`. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}

/**
 * Mobile bottom sheet.
 *
 * Uses the iOS-standard "detents" look: content scrolls, the grabber and
 * footer stay pinned, and the footer sits above the keyboard via
 * `useVisualViewport`-free CSS (`padding-bottom` + `dvh` units).
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  onSubmit,
}: SheetProps) {
  const [mounted, setMounted] = useState(open);
  const [animating, setAnimating] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);

  // Mount/unmount with a delayed exit so the slide-down animation can run.
  useEffect(() => {
    if (open) {
      setMounted(true);
      const t = window.setTimeout(() => setAnimating(true), 10);
      return () => window.clearTimeout(t);
    }
    setAnimating(false);
    const t = window.setTimeout(() => setMounted(false), 260);
    return () => window.clearTimeout(t);
  }, [open]);

  // Focus trap + Escape to close.
  useEffect(() => {
    if (!open) return;
    lastFocused.current = document.activeElement as HTMLElement | null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const sheet = sheetRef.current;
      if (!sheet) return;
      const focusables = sheet.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      lastFocused.current?.focus?.();
    };
  }, [open, onClose]);

  // Lock background scroll while open.
  useEffect(() => {
    if (!mounted) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [mounted]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose],
  );

  if (!mounted) return null;

  return (
    <div
      className={`${classes.scrim} ${animating ? classes.scrimIn : ''}`}
      onClick={handleBackdropClick}
      role="presentation"
    >
      <div
        ref={sheetRef}
        className={`${classes.sheet} ${animating ? classes.sheetIn : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="noir-sheet-title"
      >
        <div className={classes.grabberRow}>
          <span className={classes.grabber} aria-hidden="true" />
        </div>

        <header className={classes.header}>
          <div className={classes.heading}>
            <h2 id="noir-sheet-title" className={classes.title}>
              {title}
            </h2>
            {description ? (
              <p className={classes.description}>{description}</p>
            ) : null}
          </div>
          <IconButton
            icon={X}
            label="بستن"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className={classes.close}
          />
        </header>

        {onSubmit ? (
          // noValidate: we run our own Persian validation messages.
          <form className={classes.body} onSubmit={onSubmit} noValidate>
            <div className={classes.content}>{children}</div>
            {footer ? <div className={classes.footer}>{footer}</div> : null}
          </form>
        ) : (
          <div className={classes.body}>
            <div className={classes.content}>{children}</div>
            {footer ? <div className={classes.footer}>{footer}</div> : null}
          </div>
        )}
      </div>
    </div>
  );
}
