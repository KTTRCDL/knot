import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';

export type GetAppInfoInput = Record<string, never>;

export interface GetAppInfoOutput {
  version: string;
  buildProfile: string;
}

export async function getAppInfo(
  _input: GetAppInfoInput
): Promise<Result<GetAppInfoOutput, KnotError>> {
  try {
    const raw = await invoke<{ version: string; build_profile: string }>('get_app_info', { input: {} });
    return { ok: true, value: { version: raw.version, buildProfile: raw.build_profile } };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}

function toKnotError(raw: unknown): KnotError {
  if (raw && typeof raw === 'object' && 'kind' in raw) return raw as KnotError;
  return { kind: 'IoError', reason: String(raw) };
}
