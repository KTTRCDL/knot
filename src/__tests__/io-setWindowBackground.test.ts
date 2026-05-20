import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setWindowBackground } from '../io/setWindowBackground';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
import { invoke } from '@tauri-apps/api/core';

describe('setWindowBackground', () => {
  beforeEach(() => { vi.mocked(invoke).mockReset(); });

  it('returns ok with empty output when Rust resolves', async () => {
    vi.mocked(invoke).mockResolvedValue({});
    const result = await setWindowBackground({ color: '#1c1c1f' });
    expect(result).toEqual({ ok: true, value: {} });
  });

  it('returns err with KnotError when Rust rejects with a tagged error', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'InvalidInput', reason: 'bad hex' });
    const result = await setWindowBackground({ color: 'not-a-hex' });
    expect(result).toEqual({ ok: false, error: { kind: 'InvalidInput', reason: 'bad hex' } });
  });

  it('never throws even on unexpected error shape', async () => {
    vi.mocked(invoke).mockRejectedValue('unexpected string error');
    const result = await setWindowBackground({ color: '#ffffff' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('IoError');
  });
});
