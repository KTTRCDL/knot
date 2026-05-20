export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type KnotError =
  | { kind: 'NotFound'; path: string }
  | { kind: 'PermissionDenied'; path: string }
  | { kind: 'InvalidInput'; reason: string }
  | { kind: 'IoError'; reason: string };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

/** Normalize an unknown caught value into a KnotError. */
export function toKnotError(raw: unknown): KnotError {
  if (raw && typeof raw === 'object' && 'kind' in raw) return raw as KnotError;
  return { kind: 'IoError', reason: String(raw) };
}
