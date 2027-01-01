import { useEffect } from 'react';

interface ScrollLockSnapshot {
  htmlOverflow: string;
  bodyOverflow: string;
  bodyPaddingRight: string;
  htmlOverscrollBehavior: string;
  bodyOverscrollBehavior: string;
}

interface ScrollLockEnv {
  doc: Pick<Document, 'documentElement' | 'body'>;
  win: Pick<Window, 'innerWidth' | 'getComputedStyle'>;
}

const DEFAULT_LOCK_KEY = '__default__';
const lockCounts = new WeakMap<object, number>();
const lockSnapshots = new WeakMap<object, ScrollLockSnapshot>();

function resolveDefaultEnv(): ScrollLockEnv | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  if (!document.documentElement || !document.body) return null;
  return { doc: document, win: window };
}

/**
 * Mengunci scroll halaman belakang memakai penghitung (reference counting)
 * sehingga overlay bertumpuk (misal Popover di dalam Modal) tetap terkunci
 * sampai seluruh overlay tertutup. Mengembalikan fungsi lepas yang idempoten.
 */
export function acquireScrollLock(customEnv?: ScrollLockEnv): () => void {
  const env = customEnv ?? resolveDefaultEnv();
  if (!env) return () => {};

  const { doc, win } = env;
  const key = doc.documentElement ?? DEFAULT_LOCK_KEY;
  const current = lockCounts.get(key) ?? 0;

  if (current === 0) {
    const htmlStyle = doc.documentElement.style;
    const bodyStyle = doc.body.style;
    lockSnapshots.set(key, {
      htmlOverflow: htmlStyle.overflow,
      bodyOverflow: bodyStyle.overflow,
      bodyPaddingRight: bodyStyle.paddingRight,
      htmlOverscrollBehavior: htmlStyle.overscrollBehavior,
      bodyOverscrollBehavior: bodyStyle.overscrollBehavior,
    });

    const scrollbarWidth = Math.max(0, win.innerWidth - doc.documentElement.clientWidth);
    if (scrollbarWidth > 0) {
      const computedPadding = Number.parseFloat(win.getComputedStyle(doc.body).paddingRight) || 0;
      bodyStyle.paddingRight = `${computedPadding + scrollbarWidth}px`;
    }

    htmlStyle.overflow = 'hidden';
    bodyStyle.overflow = 'hidden';
    htmlStyle.overscrollBehavior = 'none';
    bodyStyle.overscrollBehavior = 'none';
  }

  lockCounts.set(key, current + 1);

  let released = false;
  return () => {
    if (released) return;
    released = true;

    const active = lockCounts.get(key) ?? 0;
    if (active <= 1) {
      lockCounts.delete(key);
      const snapshot = lockSnapshots.get(key);
      lockSnapshots.delete(key);
      if (snapshot) {
        doc.documentElement.style.overflow = snapshot.htmlOverflow;
        doc.body.style.overflow = snapshot.bodyOverflow;
        doc.body.style.paddingRight = snapshot.bodyPaddingRight;
        doc.documentElement.style.overscrollBehavior = snapshot.htmlOverscrollBehavior;
        doc.body.style.overscrollBehavior = snapshot.bodyOverscrollBehavior;
      }
      return;
    }

    lockCounts.set(key, active - 1);
  };
}

/** Membaca jumlah kunci scroll aktif pada dokumen saat ini (untuk keperluan pengujian). */
export function getActiveScrollLockCount(customEnv?: ScrollLockEnv): number {
  const env = customEnv ?? resolveDefaultEnv();
  if (!env) return 0;
  return lockCounts.get(env.doc.documentElement) ?? 0;
}

/**
 * Mengunci scroll halaman belakang selama `locked` bernilai true,
 * dan otomatis melepasnya saat false atau komponen dilepas.
 */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    return acquireScrollLock();
  }, [locked]);
}
