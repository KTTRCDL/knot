import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';
import { toKnotError } from './result';

export interface ThemeInfo {
  id: string;
  name: string;
  kind: string;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ListThemesInput {}

export interface ListThemesOutput {
  themes: ThemeInfo[];
}

export async function listThemes(
  _input?: ListThemesInput,
): Promise<Result<ListThemesOutput, KnotError>> {
  try {
    const value = await invoke<ListThemesOutput>('list_themes', { input: _input ?? {} });
    return { ok: true, value };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}
