import { listen } from '@tauri-apps/api/event';
import { useThemesStore } from './themesStore';

/**
 * Start the theme watcher: load the initial theme list from Rust and
 * subscribe to `theme-list-changed` events emitted by the Rust file
 * watcher.
 *
 * Call once during app startup (e.g. in main.tsx).
 *
 * @returns A cleanup function that unsubscribes from the event.
 */
export async function startThemeWatcher(): Promise<() => void> {
  // Initial load
  await useThemesStore.getState().loadThemes();

  // Subscribe to file-change events from the Rust file watcher.
  const unlisten = await listen<void>('theme-list-changed', () => {
    void useThemesStore.getState().refreshThemes();
  });

  return unlisten;
}
