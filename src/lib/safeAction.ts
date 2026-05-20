import { message } from '@tauri-apps/plugin-dialog';
import type { Result, KnotError } from '../io/result';

const friendlyMessage = (label: string, e: KnotError): string => {
  switch (e.kind) {
    case 'NotFound': return `File not found: ${e.path}`;
    case 'PermissionDenied': return `KNOT doesn't have permission to access ${e.path}.`;
    case 'InvalidInput': return `${label} failed: ${e.reason}`;
    case 'IoError': return `${label} failed: ${e.reason}`;
    default:
      return ((_exhaustiveCheck: never) => `${label} failed: unknown error`)(e);
  }
};

export async function safeAction<T>(
  label: string,
  action: () => Promise<Result<T, KnotError>>
): Promise<Result<T, KnotError>> {
  try {
    const result = await action();
    if (!result.ok) {
      await message(friendlyMessage(label, result.error), { kind: 'error', title: label });
    }
    return result;
  } catch (raw) {
    const error: KnotError = { kind: 'IoError', reason: String(raw) };
    await message(friendlyMessage(label, error), { kind: 'error', title: label });
    return { ok: false, error };
  }
}
