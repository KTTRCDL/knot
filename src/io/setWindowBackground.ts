import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';
import { toKnotError } from './result';

export interface SetWindowBackgroundInput { color: string; }
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SetWindowBackgroundOutput {}

export async function setWindowBackground(input: SetWindowBackgroundInput): Promise<Result<SetWindowBackgroundOutput, KnotError>> {
  try {
    const value = await invoke<SetWindowBackgroundOutput>('set_window_background', { input });
    return { ok: true, value };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}
