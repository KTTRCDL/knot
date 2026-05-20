import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn().mockResolvedValue({}) }));
import { invoke } from '@tauri-apps/api/core';
import { useThemeStore } from '../state/theme';
import { syncThemeMenuToStore } from '../menu/themeMenuSync';

describe('themeMenuSync', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockClear();
    useThemeStore.setState({ mode: 'system' });
  });

  it('calls set_theme_mode on Rust when store mode changes', async () => {
    const unsub = syncThemeMenuToStore();
    useThemeStore.getState().setMode('dark');
    await new Promise((r) => setTimeout(r, 0));
    expect(invoke).toHaveBeenCalledWith('set_theme_mode', { input: { mode: 'dark' } });
    unsub();
  });

  it('does not call Rust if mode does not actually change', async () => {
    const unsub = syncThemeMenuToStore();
    useThemeStore.getState().setMode('system');
    await new Promise((r) => setTimeout(r, 0));
    expect(invoke).not.toHaveBeenCalled();
    unsub();
  });
});
