import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFile } from '../io/readFile';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
import { invoke } from '@tauri-apps/api/core';

describe('readFile', () => {
  beforeEach(() => { vi.mocked(invoke).mockReset(); });

  it('returns ok with content when Rust resolves', async () => {
    vi.mocked(invoke).mockResolvedValue({ content: 'hello' });
    const result = await readFile({ path: '/x.md' });
    expect(result).toEqual({ ok: true, value: { content: 'hello' } });
  });

  it('returns err with KnotError when Rust rejects with a tagged error', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'NotFound', path: '/x.md' });
    const result = await readFile({ path: '/x.md' });
    expect(result).toEqual({ ok: false, error: { kind: 'NotFound', path: '/x.md' } });
  });

  it('never throws even on unexpected error shape', async () => {
    vi.mocked(invoke).mockRejectedValue('unexpected string error');
    const result = await readFile({ path: '/x.md' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('IoError');
  });
});
