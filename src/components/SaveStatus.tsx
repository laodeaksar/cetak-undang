import * as stylex from '@stylexjs/stylex';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { componentStyles } from '@/styles/components';

export type SaveStatusState = 'idle' | 'saving' | 'saved' | 'error';

export interface SaveStatusValue {
  state: SaveStatusState;
  detail?: string;
}

interface SaveStatusContextValue extends SaveStatusValue {
  setSaveStatus: (state: SaveStatusState, detail?: string) => void;
}

const DEFAULT_VALUE: SaveStatusContextValue = {
  state: 'idle',
  detail: undefined,
  setSaveStatus: () => {},
};

const SaveStatusContext = createContext<SaveStatusContextValue>(DEFAULT_VALUE);

export function useSaveStatus(): SaveStatusContextValue {
  return useContext(SaveStatusContext);
}

/** Sinkronkan status simpan halaman aktif ke indikator bilah atas (navbar). */
export function useSyncSaveStatus(state: SaveStatusState, detail?: string): void {
  const { setSaveStatus } = useSaveStatus();

  useEffect(() => {
    setSaveStatus(state, detail);
  }, [setSaveStatus, state, detail]);

  useEffect(() => {
    return () => setSaveStatus('idle', undefined);
  }, [setSaveStatus]);
}

export function SaveStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SaveStatusValue>({ state: 'idle' });

  const setSaveStatus = useCallback((state: SaveStatusState, detail?: string) => {
    setStatus((prev) =>
      prev.state === state && prev.detail === detail ? prev : { state, detail },
    );
  }, []);

  const value = useMemo(
    () => ({ ...status, setSaveStatus }),
    [status, setSaveStatus],
  );

  return (
    <SaveStatusContext.Provider value={value}>{children}</SaveStatusContext.Provider>
  );
}

export interface SaveStatusIndicatorProps {
  state: SaveStatusState;
  detail?: string;
}

export function SaveStatusIndicator({ state, detail }: SaveStatusIndicatorProps) {
  const label =
    state === 'saving'
      ? 'Menyimpan…'
      : state === 'error'
        ? 'Gagal simpan'
        : 'Tersimpan';

  const fallbackTooltip =
    state === 'saving'
      ? 'Menyimpan perubahan ke browser ini…'
      : state === 'error'
        ? 'Gagal menyimpan perubahan di browser ini'
        : 'Tersimpan otomatis di browser ini';

  const dotStyle =
    state === 'saving'
      ? componentStyles.shellSaveDotSaving
      : state === 'error'
        ? componentStyles.shellSaveDotError
        : componentStyles.shellSaveDotSaved;

  return (
    <span
      role="status"
      aria-live="polite"
      data-save-status={state}
      title={detail || fallbackTooltip}
      {...stylex.props(componentStyles.shellSaveStatus)}
    >
      <span
        aria-hidden="true"
        {...stylex.props(componentStyles.shellSaveDot, dotStyle)}
      />
      <span>{label}</span>
    </span>
  );
}
