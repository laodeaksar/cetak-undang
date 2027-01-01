import * as stylex from '@stylexjs/stylex';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { componentStyles } from '@/styles/components';
import { Button } from './Button';
import { Modal } from './Modal';

export type ConfirmVariant = 'danger' | 'primary';

export interface ConfirmOptions {
  title: ReactNode;
  description: ReactNode;
  detail?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

interface PendingConfirm {
  options: ConfirmOptions;
  resolve: (confirmed: boolean) => void;
}

const ConfirmContext = createContext<ConfirmFn>(async () => false);

/** Hook konfirmasi terpusat; selalu membuka modal di tengah layar (HP & desktop). */
export function useConfirm(): ConfirmFn {
  return useContext(ConfirmContext);
}

export interface ConfirmDialogProps {
  open: boolean;
  options: ConfirmOptions | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({ open, options, onCancel, onConfirm }: ConfirmDialogProps) {
  if (!open || !options) return null;

  const {
    title,
    description,
    detail,
    confirmLabel = 'Lanjutkan',
    cancelLabel = 'Batal',
    variant = 'danger',
  } = options;

  return (
    <Modal
      open
      placement="center"
      size="sm"
      role="alertdialog"
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={variant} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p {...stylex.props(componentStyles.confirmMessage)}>{description}</p>
      {detail ? <p {...stylex.props(componentStyles.confirmDetail)}>{detail}</p> : null}
    </Modal>
  );
}

/** Penyedia dialog konfirmasi global (selalu di tengah layar). */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const queueRef = useRef<PendingConfirm[]>([]);
  const pendingRef = useRef<PendingConfirm | null>(null);
  pendingRef.current = pending;

  const settle = useCallback((result: boolean) => {
    const current = pendingRef.current;
    if (!current) return;
    current.resolve(result);
    const next = queueRef.current.shift() ?? null;
    pendingRef.current = next;
    setPending(next);
  }, []);

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      const entry: PendingConfirm = { options, resolve };
      if (!pendingRef.current) {
        pendingRef.current = entry;
        setPending(entry);
      } else {
        queueRef.current.push(entry);
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (pendingRef.current) {
        pendingRef.current.resolve(false);
        pendingRef.current = null;
      }
      while (queueRef.current.length > 0) {
        queueRef.current.shift()?.resolve(false);
      }
    };
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog
        open={Boolean(pending)}
        options={pending?.options ?? null}
        onCancel={() => settle(false)}
        onConfirm={() => settle(true)}
      />
    </ConfirmContext.Provider>
  );
}
