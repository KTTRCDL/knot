import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';

export interface ReadFileInput { path: string; }
export interface ReadFileOutput { content: string; }

export async function readFile(input: ReadFileInput): Promise<Result<ReadFileOutput, KnotError>> {
  try {
    const value = await invoke<ReadFileOutput>('read_file', { input });
    return { ok: true, value };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}

function toKnotError(raw: unknown): KnotError {
  if (raw && typeof raw === 'object' && 'kind' in raw) return raw as KnotError;
  return { kind: 'IoError', reason: String(raw) };
}
