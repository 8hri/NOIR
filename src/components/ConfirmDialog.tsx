import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { Sheet } from './Sheet';
import classes from './ConfirmDialog.module.css';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation for destructive operations (delete task/course/project, clear
 * data). The message must explain the effect, per spec.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      <div className={classes.body}>
        <div className={classes.iconWrap} aria-hidden="true">
          <AlertTriangle size={24} strokeWidth={1.6} className={classes.icon} />
        </div>
        <div className={classes.message}>{message}</div>
      </div>
      <footer className={classes.actions}>
        <Button variant="secondary" block onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          variant={destructive ? 'danger' : 'primary'}
          block
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </footer>
    </Sheet>
  );
}
