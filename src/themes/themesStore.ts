import { create } from 'zustand';
import type { Result, KnotError } from '../io/result';
import { listThemes, type ThemeInfo } from '../io/listThemes';

export type { ThemeInfo };

/** Extract a human-readable message from any KnotError variant. */
function knotErrorMessage(e: KnotError): string {
  switch (e.kind) {
    case 'NotFound':
    case 'PermissionDenied':
      return `${e.kind}: ${e.path}`;
    case 'InvalidInput':
    case 'IoError':
      return e.reason;
  }
}

interface ThemesState {
  themes: ThemeInfo[];
  loading: boolean;
  error: string | null;
  loadThemes: () => Promise<void>;
  refreshThemes: () => Promise<void>;
}

export const useThemesStore = create<ThemesState>((set, get) => ({
  themes: [],
  loading: false,
  error: null,

  loadThemes: async () => {
    set({ loading: true, error: null });
    const result: Result<{ themes: ThemeInfo[] }, KnotError> =
      await listThemes();
    if (result.ok) {
      set({ themes: result.value.themes, loading: false, error: null });
    } else {
      set({
        error: knotErrorMessage(result.error),
        loading: false,
      });
    }
  },

  refreshThemes: async () => {
    await get().loadThemes();
  },
}));
