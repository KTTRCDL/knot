import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getAppInfo } from '../io/getAppInfo';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));
import { invoke } from '@tauri-apps/api/core';

describe('getAppInfo', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it('returns ok with version and buildProfile when Rust resolves', async () => {
    vi.mocked(invoke).mockResolvedValue({ version: '0.1.0', build_profile: 'debug' });
    const result = await getAppInfo({});
    expect(result).toEqual({ ok: true, value: { version: '0.1.0', buildProfile: 'debug' } });
  });

  it('returns err with KnotError when Rust rejects with a tagged error', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'IoError', reason: 'something broke' });
    const result = await getAppInfo({});
    expect(result).toEqual({
      ok: false,
      error: { kind: 'IoError', reason: 'something broke' },
    });
  });

  it('never throws even on unexpected error shape', async () => {
    vi.mocked(invoke).mockRejectedValue('unexpected string error');
    const result = await getAppInfo({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('IoError');
    }
  });
});
