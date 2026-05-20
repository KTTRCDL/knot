import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';
import { toKnotError } from './result';

export interface ReadThemeCssInput {
  id: string;
}

export interface ReadThemeCssOutput {
  css: string;
}

export async function readThemeCss(
  input: ReadThemeCssInput,
): Promise<Result<ReadThemeCssOutput, KnotError>> {
  try {
    const value = await invoke<ReadThemeCssOutput>('read_theme_css', { input });
    return { ok: true, value };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}
