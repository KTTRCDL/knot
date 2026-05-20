import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeState {
  mode: ThemeMode;
  activeThemeId: string;
  setMode: (mode: ThemeMode) => void;
  setActiveThemeId: (id: string) => void;
}

const STORAGE_KEY_MODE = 'knot.theme.mode';
const STORAGE_KEY_THEME = 'knot.theme.activeThemeId';

function applyDomAttribute(mode: ThemeMode): void {
  if (typeof document !== 'undefined') {
    if (mode === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', mode);
    }
  }
}

export function loadInitialMode(): ThemeMode {
  if (typeof localStorage === 'undefined') return 'system';
  const raw = localStorage.getItem(STORAGE_KEY_MODE);
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  // Migration: read old M1 key
  const old = localStorage.getItem('knot.theme');
  if (old === 'light' || old === 'dark' || old === 'system') {
    localStorage.setItem(STORAGE_KEY_MODE, old);
    localStorage.removeItem('knot.theme');
    return old;
  }
  return 'system';
}

export function loadInitialThemeId(): string {
  if (typeof localStorage === 'undefined') return 'builtin-system';
  return localStorage.getItem(STORAGE_KEY_THEME) ?? 'builtin-system';
}

const initialMode = loadInitialMode();
applyDomAttribute(initialMode);

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: initialMode,
  activeThemeId: loadInitialThemeId(),
  setMode: (mode) => {
    set({ mode });
    if (typeof localStorage !== 'undefined')
      localStorage.setItem(STORAGE_KEY_MODE, mode);
    applyDomAttribute(mode);
    // Sync native window background (best-effort, degrades gracefully in tests).
    if (typeof window !== 'undefined') {
      requestAnimationFrame(async () => {
        try {
          const bg = getComputedStyle(document.documentElement).getPropertyValue('--knot-bg').trim();
          if (bg) {
            const { setWindowBackground } = await import('../io/setWindowBackground');
            void setWindowBackground({ color: bg });
          }
        } catch {
          // Ignore — e.g., test environment without Tauri
        }
        // Reset mermaid renderer (clear SVG cache + force re-init with new theme).
        try {
          const { resetMermaidForThemeChange } = await import(
            '../renderers/mermaid'
          );
          resetMermaidForThemeChange();
        } catch {
          // Graceful if mermaid module is not available (e.g. test environment)
        }
      });
    }
    // Inject or clear user theme CSS (async, best-effort).
    syncUserThemeCss(get().activeThemeId);
  },
  setActiveThemeId: (id) => {
    set({ activeThemeId: id });
    if (typeof localStorage !== 'undefined')
      localStorage.setItem(STORAGE_KEY_THEME, id);
    syncUserThemeCss(id);
  },
}));

/** Load and inject CSS for a user theme, or clear injected CSS for built-in. */
async function syncUserThemeCss(id: string): Promise<void> {
  if (id.startsWith('user-') && typeof document !== 'undefined') {
    try {
      const { readThemeCss } = await import('../io/readThemeCss');
      const result = await readThemeCss({ id });
      if (result.ok) {
        const { injectThemeCss } = await import('../themes/injectThemeCss');
        injectThemeCss(result.value.css);
      }
    } catch {
      // Graceful degradation in test or non-Tauri environments.
    }
  } else if (typeof document !== 'undefined') {
    try {
      const { clearThemeCss } = await import('../themes/injectThemeCss');
      clearThemeCss();
    } catch {
      // Ignore.
    }
  }
}
