import { invoke } from '@tauri-apps/api/core';
import { useThemeStore, type ThemeMode } from '../state/theme';

export function syncThemeMenuToStore(): () => void {
  // Initial sync — menu starts with System checked but store may differ.
  const current = useThemeStore.getState().mode;
  void invoke('set_theme_mode', { input: { mode: current } }).catch(() => {});

  let last: ThemeMode = current;
  return useThemeStore.subscribe((state) => {
    if (state.mode !== last) {
      last = state.mode;
      void invoke('set_theme_mode', { input: { mode: state.mode } }).catch((e) => {
        console.warn('failed to sync theme menu', e);
      });
    }
  });
}
