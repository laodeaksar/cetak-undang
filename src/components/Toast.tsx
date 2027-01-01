import * as stylex from '@stylexjs/stylex';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { componentStyles } from '@/styles/components';
import { IconButton } from './IconButton';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType, durationMs?: number) => void;
  dismissToast: (id: string) => void;
}

const NOOP_CONTEXT: ToastContextValue = {
  showToast: () => {},
  dismissToast: () => {},
};

const ToastContext = createContext<ToastContextValue>(NOOP_CONTEXT);

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

function ToastIcon({ type }: { type: ToastType }) {
  if (type === 'success') return <CheckCircle2 size={18} aria-hidden="true" />;
  if (type === 'warning') return <AlertTriangle size={18} aria-hidden="true" />;
  if (type === 'error') return <AlertCircle size={18} aria-hidden="true" />;
  return <Info size={18} aria-hidden="true" />;
}

export function ToastList({
  items,
  onDismiss,
}: {
  items: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div
      data-toast-list="true"
      aria-live="polite"
      {...stylex.props(componentStyles.toastContainer)}
    >
      {items.map((item) => (
        <div
          key={item.id}
          role={item.type === 'error' ? 'alert' : 'status'}
          {...stylex.props(
            componentStyles.toastItem,
            item.type === 'success' && componentStyles.toastSuccess,
            item.type === 'warning' && componentStyles.toastWarning,
            item.type === 'error' && componentStyles.toastError,
            item.type === 'info' && componentStyles.toastInfo,
          )}
        >
          <ToastIcon type={item.type} />
          <p {...stylex.props(componentStyles.toastText)}>{item.message}</p>
          <IconButton
            variant="ghost"
            size="sm"
            shape="circle"
            label="Tutup pemberitahuan"
            onClick={() => onDismiss(item.id)}
            icon={<X size={16} aria-hidden="true" />}
          />
        </div>
      ))}
    </div>
  );
}

/** Penyedia notifikasi melayang di pojok layar (adaptasi dari laodeaksar/pos). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismissToast = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setItems((list) => list.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'info', durationMs = 4000) => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      setItems((list) => [...list.slice(-3), { id, message, type }]);
      if (durationMs > 0) {
        const timer = setTimeout(() => dismissToast(id), durationMs);
        timers.current.set(id, timer);
      }
    },
    [dismissToast],
  );

  useEffect(
    () => () => {
      for (const timer of timers.current.values()) clearTimeout(timer);
      timers.current.clear();
    },
    [],
  );

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastList items={items} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}
