import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';

export interface FileExistsInput { path: string; }
export interface FileExistsOutput { exists: boolean; }

export async function fileExists(input: FileExistsInput): Promise<Result<FileExistsOutput, KnotError>> {
  try {
    const value = await invoke<FileExistsOutput>('file_exists', { input });
    return { ok: true, value };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}

function toKnotError(raw: unknown): KnotError {
  if (raw && typeof raw === 'object' && 'kind' in raw) return raw as KnotError;
  return { kind: 'IoError', reason: String(raw) };
}
