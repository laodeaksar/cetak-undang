import * as stylex from '@stylexjs/stylex';
import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { componentStyles } from '@/styles/components';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'lg';
  /** Pakai 'alertdialog' untuk konfirmasi tindakan yang tidak bisa dibatalkan. */
  role?: 'dialog' | 'alertdialog';
}

export function Modal({ open, onClose, title, children, footer, size = 'md', role = 'dialog' }: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement;
    dialogRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (openerRef.current instanceof HTMLElement) openerRef.current.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      {...stylex.props(componentStyles.modalBackdrop)}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        {...stylex.props(componentStyles.modal, size === 'lg' && componentStyles.modalLg)}
      >
        <h2 id={titleId} {...stylex.props(componentStyles.modalTitle)}>
          {title}
        </h2>
        {children}
        {footer ? <div {...stylex.props(componentStyles.modalFooter)}>{footer}</div> : null}
      </div>
    </div>
  );
}
