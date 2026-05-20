import { describe, it, expect, vi, beforeEach } from 'vitest';
import { listThemes } from '../io/listThemes';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));
import { invoke } from '@tauri-apps/api/core';

describe('listThemes', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it('returns ok with themes when Rust resolves', async () => {
    vi.mocked(invoke).mockResolvedValue({
      themes: [
        { id: 'builtin-light', name: 'Light', kind: 'builtin' },
      ],
    });
    const result = await listThemes();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.themes).toHaveLength(1);
      expect(result.value.themes[0].id).toBe('builtin-light');
    }
  });

  it('returns err with KnotError when Rust rejects', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'IoError', reason: 'watcher error' });
    const result = await listThemes();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('IoError');
    }
  });

  it('never throws even on unexpected error shape', async () => {
    vi.mocked(invoke).mockRejectedValue('unexpected');
    const result = await listThemes();
    expect(result.ok).toBe(false);
  });
});
