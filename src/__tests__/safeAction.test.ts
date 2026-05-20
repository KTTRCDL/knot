import { describe, it, expect, vi, beforeEach } from 'vitest';
import { message } from '@tauri-apps/plugin-dialog';
import { safeAction } from '../lib/safeAction';
import type { Result, KnotError } from '../io/result';

vi.mock('@tauri-apps/plugin-dialog', () => ({ message: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('safeAction with KnotError', () => {
  it('surfaces NotFound with a user-friendly message', async () => {
    const action = vi.fn(async (): Promise<Result<void, KnotError>> => ({
      ok: false, error: { kind: 'NotFound', path: '/missing.md' },
    }));
    await safeAction('Open', action);
    expect(vi.mocked(message)).toHaveBeenCalledWith(
      expect.stringContaining('File not found'),
      expect.objectContaining({ kind: 'error' })
    );
  });

  it('surfaces PermissionDenied differently', async () => {
    const action = vi.fn(async (): Promise<Result<void, KnotError>> => ({
      ok: false, error: { kind: 'PermissionDenied', path: '/private/x.md' },
    }));
    await safeAction('Open', action);
    expect(vi.mocked(message)).toHaveBeenCalledWith(
      expect.stringContaining("doesn't have permission"),
      expect.objectContaining({ kind: 'error' })
    );
  });

  it('does nothing on ok result', async () => {
    const action = vi.fn(async (): Promise<Result<void, KnotError>> => ({ ok: true, value: undefined }));
    await safeAction('Save', action);
    expect(vi.mocked(message)).not.toHaveBeenCalled();
  });
});
