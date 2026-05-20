import { invoke } from '@tauri-apps/api/core';
import { useThemeStore, type ThemeMode } from '../state/theme';

export function syncThemeMenuToStore(): () => void {
  let last: ThemeMode = useThemeStore.getState().mode;
  return useThemeStore.subscribe((state) => {
    if (state.mode !== last) {
      last = state.mode;
      void invoke('set_theme_mode', { input: { mode: state.mode } }).catch((e) => {
        console.warn('failed to sync theme menu', e);
      });
    }
  });
}
