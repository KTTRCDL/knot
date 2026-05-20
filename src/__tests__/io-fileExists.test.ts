import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fileExists } from '../io/fileExists';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
import { invoke } from '@tauri-apps/api/core';

describe('fileExists', () => {
  beforeEach(() => { vi.mocked(invoke).mockReset(); });

  it('returns ok with exists=true when Rust resolves true', async () => {
    vi.mocked(invoke).mockResolvedValue({ exists: true });
    const result = await fileExists({ path: '/x.md' });
    expect(result).toEqual({ ok: true, value: { exists: true } });
  });

  it('returns ok with exists=false when Rust resolves false', async () => {
    vi.mocked(invoke).mockResolvedValue({ exists: false });
    const result = await fileExists({ path: '/missing.md' });
    expect(result).toEqual({ ok: true, value: { exists: false } });
  });

  it('never throws even on unexpected error shape', async () => {
    vi.mocked(invoke).mockRejectedValue('unexpected string error');
    const result = await fileExists({ path: '/x.md' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('IoError');
  });
});
