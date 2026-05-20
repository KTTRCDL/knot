import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readThemeCss } from '../io/readThemeCss';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));
import { invoke } from '@tauri-apps/api/core';

describe('readThemeCss', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it('returns ok with CSS for a valid theme', async () => {
    vi.mocked(invoke).mockResolvedValue({ css: ':root { --knot-bg: red; }' });
    const result = await readThemeCss({ id: 'user-test' });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.css).toContain('--knot-bg');
    }
  });

  it('returns ok with empty CSS for built-in themes', async () => {
    vi.mocked(invoke).mockResolvedValue({ css: '' });
    const result = await readThemeCss({ id: 'builtin-light' });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.css).toBe('');
    }
  });

  it('returns err with KnotError when Rust rejects', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'NotFound', path: 'user-unknown' });
    const result = await readThemeCss({ id: 'user-unknown' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('NotFound');
    }
  });

  it('never throws even on unexpected error shape', async () => {
    vi.mocked(invoke).mockRejectedValue(42);
    const result = await readThemeCss({ id: 'user-test' });
    expect(result.ok).toBe(false);
  });
});
