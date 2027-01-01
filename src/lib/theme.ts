/**
 * Pengelolaan tema Terang / Gelap / Sistem (adaptasi dari laodeaksar/pos),
 * dengan penyimpanan lokal di browser dan transisi anti-kedip.
 */

export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'cetakundang_theme';
export const THEME_SWITCHING_ATTR = 'data-theme-switching';

let pendingCleanupCancel: (() => void) | null = null;

export function getStoredThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
  } catch {
    // Abaikan bila penyimpanan lokal tidak tersedia.
  }
  return 'system';
}

export function getThemeAttributeValue(preference: ThemePreference): 'light' | 'dark' | null {
  if (preference === 'light') return 'light';
  if (preference === 'dark') return 'dark';
  return null;
}

function scheduleTransitionUnlock(root: HTMLElement): void {
  if (pendingCleanupCancel) {
    pendingCleanupCancel();
    pendingCleanupCancel = null;
  }
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
    const timer = setTimeout(() => {
      root.removeAttribute(THEME_SWITCHING_ATTR);
      pendingCleanupCancel = null;
    }, 0);
    pendingCleanupCancel = () => clearTimeout(timer);
    return;
  }
  let frame2: number | null = null;
  const frame1 = window.requestAnimationFrame(() => {
    frame2 = window.requestAnimationFrame(() => {
      root.removeAttribute(THEME_SWITCHING_ATTR);
      pendingCleanupCancel = null;
    });
  });
  pendingCleanupCancel = () => {
    window.cancelAnimationFrame(frame1);
    if (frame2 !== null) {
      window.cancelAnimationFrame(frame2);
    }
  };
}

export interface ApplyThemeOptions {
  /** Bekukan transisi CSS sementara selama 1 frame agar layar berubah serentak tanpa kedip. */
  suppressTransitions?: boolean;
}

export function applyThemePreference(
  preference: ThemePreference,
  options: ApplyThemeOptions = {},
): void {
  if (typeof document === 'undefined') return;
  const { suppressTransitions = true } = options;
  const root = document.documentElement;
  const currentAttr = root.getAttribute('data-theme');
  const nextAttr = getThemeAttributeValue(preference);
  const attrChanged = currentAttr !== nextAttr;

  if (suppressTransitions && attrChanged) {
    if (pendingCleanupCancel) {
      pendingCleanupCancel();
      pendingCleanupCancel = null;
    }
    root.setAttribute(THEME_SWITCHING_ATTR, 'true');
    void root.offsetHeight;
  }

  if (nextAttr) {
    root.setAttribute('data-theme', nextAttr);
  } else {
    root.removeAttribute('data-theme');
  }

  if (suppressTransitions && attrChanged) {
    void root.offsetHeight;
    scheduleTransitionUnlock(root);
  }

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Abaikan bila penyimpanan lokal tidak tersedia.
  }
}

/** Skrip kecil di <head> sebelum render pertama agar tema tidak berkedip. */
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}');if(p==='light'||p==='dark'){document.documentElement.setAttribute('data-theme',p);}else{document.documentElement.removeAttribute('data-theme');}}catch(e){}})();`;
