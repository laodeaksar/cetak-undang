import * as stylex from '@stylexjs/stylex';
import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { componentStyles } from '@/styles/components';
import { useBodyScrollLock } from '@/lib/scrollLock';
import { IconButton } from './IconButton';

export type ModalPlacement = 'responsive' | 'center';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /**
   * 'responsive' (bawaan): menempel di bawah layar pada HP dan di tengah pada desktop.
   * 'center': selalu di tengah layar (dipakai oleh dialog konfirmasi useConfirm).
   */
  placement?: ModalPlacement;
  /** Pakai 'alertdialog' untuk konfirmasi tindakan yang tidak bisa dibatalkan. */
  role?: 'dialog' | 'alertdialog';
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
  placement = 'responsive',
  role = 'dialog',
}: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  useBodyScrollLock(open);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement;
    if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) {
      dialogRef.current.focus();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onCloseRef.current();
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (openerRef.current instanceof HTMLElement && openerRef.current.isConnected) {
        openerRef.current.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const isCentered = placement === 'center';

  return (
    <div
      data-modal-placement={placement}
      {...stylex.props(
        componentStyles.modalBackdrop,
        !isCentered ? componentStyles.modalBackdropResponsive : null,
      )}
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
        {...stylex.props(
          componentStyles.modal,
          !isCentered ? componentStyles.modalResponsive : null,
          size === 'sm' ? componentStyles.modalSm : null,
          size === 'lg' ? componentStyles.modalLg : null,
        )}
      >
        {!isCentered ? (
          <div aria-hidden="true" {...stylex.props(componentStyles.modalHandle)} />
        ) : null}
        <div {...stylex.props(componentStyles.modalHeader)}>
          <h2 id={titleId} {...stylex.props(componentStyles.modalTitle)}>
            {title}
          </h2>
          <IconButton
            variant="ghost"
            size="sm"
            shape="circle"
            label="Tutup dialog"
            onClick={onClose}
            icon={<X size={18} aria-hidden="true" />}
          />
        </div>
        {children}
        {footer ? <div {...stylex.props(componentStyles.modalFooter)}>{footer}</div> : null}
      </div>
    </div>
  );
}
