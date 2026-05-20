import { describe, it, expect, vi, beforeEach } from 'vitest';
import { writeFile } from '../io/writeFile';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
import { invoke } from '@tauri-apps/api/core';

describe('writeFile', () => {
  beforeEach(() => { vi.mocked(invoke).mockReset(); });

  it('returns ok with bytesWritten when Rust resolves', async () => {
    vi.mocked(invoke).mockResolvedValue({ bytes_written: 42 });
    const result = await writeFile({ path: '/x.md', content: 'hi' });
    expect(result).toEqual({ ok: true, value: { bytesWritten: 42 } });
  });

  it('returns err with KnotError when Rust rejects with a tagged error', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'PermissionDenied', path: '/x.md' });
    const result = await writeFile({ path: '/x.md', content: 'hi' });
    expect(result).toEqual({ ok: false, error: { kind: 'PermissionDenied', path: '/x.md' } });
  });

  it('never throws even on unexpected error shape', async () => {
    vi.mocked(invoke).mockRejectedValue('unexpected string error');
    const result = await writeFile({ path: '/x.md', content: 'hi' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('IoError');
  });
});
