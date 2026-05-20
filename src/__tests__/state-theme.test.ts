import { describe, it, expect, beforeEach } from 'vitest';
import { useThemeStore, loadInitialMode } from '../state/theme';

describe('theme store', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: 'system', activeThemeId: 'builtin-system' });
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('starts with system mode by default', () => {
    expect(useThemeStore.getState().mode).toBe('system');
  });

  it('setMode updates the store and the DOM attribute', () => {
    useThemeStore.getState().setMode('dark');
    expect(useThemeStore.getState().mode).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('setMode system removes data-theme attribute for CSS media-query fallback', () => {
    useThemeStore.getState().setMode('light');
    useThemeStore.getState().setMode('system');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('persists mode to localStorage', () => {
    useThemeStore.getState().setMode('dark');
    expect(localStorage.getItem('knot.theme.mode')).toBe('dark');
  });

  it('hydrates from localStorage on init', () => {
    localStorage.setItem('knot.theme.mode', 'dark');
    const mode = loadInitialMode();
    expect(mode).toBe('dark');
  });
});
