import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../io/listThemes', () => ({
  listThemes: vi.fn(),
}));
vi.mock('../io/readThemeCss', () => ({
  readThemeCss: vi.fn(),
}));

import { useThemesStore } from '../themes/themesStore';
import { listThemes } from '../io/listThemes';

describe('themesStore', () => {
  beforeEach(() => {
    useThemesStore.setState({ themes: [], loading: false, error: null });
    vi.mocked(listThemes).mockReset();
  });

  it('starts with empty themes list', () => {
    expect(useThemesStore.getState().themes).toEqual([]);
    expect(useThemesStore.getState().loading).toBe(false);
    expect(useThemesStore.getState().error).toBeNull();
  });

  it('loadThemes populates themes list', async () => {
    vi.mocked(listThemes).mockResolvedValue({
      ok: true,
      value: {
        themes: [
          { id: 'builtin-system', name: 'System', kind: 'builtin' },
          { id: 'user-test', name: 'test', kind: 'user' },
        ],
      },
    });

    await useThemesStore.getState().loadThemes();
    expect(useThemesStore.getState().themes).toHaveLength(2);
    expect(useThemesStore.getState().loading).toBe(false);
    expect(useThemesStore.getState().error).toBeNull();
  });

  it('loadThemes sets error on failure', async () => {
    vi.mocked(listThemes).mockResolvedValue({
      ok: false,
      error: { kind: 'IoError' as const, reason: 'connection failed' },
    });

    await useThemesStore.getState().loadThemes();
    expect(useThemesStore.getState().error).toBe('connection failed');
    expect(useThemesStore.getState().loading).toBe(false);
  });

  it('loadThemes sets loading state', () => {
    // Don't resolve the promise so we can check intermediate state.
    vi.mocked(listThemes).mockImplementation(
      () => new Promise(() => {
        /* never resolves */
      }),
    );
    // Use void to ignore the promise.
    void useThemesStore.getState().loadThemes();
    expect(useThemesStore.getState().loading).toBe(true);
  });

  it('refreshThemes loads themes again', async () => {
    vi.mocked(listThemes).mockResolvedValue({
      ok: true,
      value: { themes: [{ id: 'builtin-light', name: 'Light', kind: 'builtin' }] },
    });

    await useThemesStore.getState().loadThemes();
    expect(useThemesStore.getState().themes).toHaveLength(1);

    vi.mocked(listThemes).mockResolvedValue({
      ok: true,
      value: {
        themes: [
          { id: 'builtin-light', name: 'Light', kind: 'builtin' },
          { id: 'user-new', name: 'new', kind: 'user' },
        ],
      },
    });

    await useThemesStore.getState().refreshThemes();
    expect(useThemesStore.getState().themes).toHaveLength(2);
  });
});
