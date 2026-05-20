import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';

export interface WriteFileInput { path: string; content: string; }
export interface WriteFileOutput { bytesWritten: number; }

export async function writeFile(input: WriteFileInput): Promise<Result<WriteFileOutput, KnotError>> {
  try {
    const raw = await invoke<{ bytes_written: number }>('write_file_atomic', { input });
    return { ok: true, value: { bytesWritten: raw.bytes_written } };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}

function toKnotError(raw: unknown): KnotError {
  if (raw && typeof raw === 'object' && 'kind' in raw) return raw as KnotError;
  return { kind: 'IoError', reason: String(raw) };
}
