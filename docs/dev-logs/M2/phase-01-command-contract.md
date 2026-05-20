# M2 Phase 1: MCP-friendly command contract + fs refactor

**Status:** DONE

## What was built

- **`KnotError` enum** (`src-tauri/src/error.rs`) -- tagged error with `NotFound`, `PermissionDenied`, `InvalidInput`, `IoError` variants. Implements `thiserror::Error`, `serde::Serialize` (`#[serde(tag = "kind")]`), and `JsonSchema`. Converts from `std::io::Error` via `From`.
- **Command contract** -- all three M1 fs commands (`read_file`, `write_file_atomic`, `file_exists`) now have `Input`/`Output` structs and return `Result<Output, KnotError>` instead of `Result<X, String>`.
- **Frontend Result type** (`src/io/result.ts`) -- discriminated union `{ ok: true; value: T } | { ok: false; error: E }` with a `KnotError` type mirroring the Rust enum.
- **Per-command io wrappers** (`src/io/readFile.ts`, `writeFile.ts`, `fileExists.ts`, `dialogs.ts`) -- each returns `Promise<Result<T, KnotError>>`, never throws.
- **`safeAction` extracted** (`src/lib/safeAction.ts`) -- pattern-matches `KnotError.kind` for user-friendly dialog messages.
- **Documentation** (`docs/architecture/commands.md`) -- contract rules, error table, per-command specs with MCP-readiness notes.

## Deviations from plan

- `write_file` renamed to `write_file_atomic` on Rust side (Tauri command name change). Frontend wrapper renamed from `writeFile` to match the `invoke('write_file_atomic', ...)` call. This was already implied by the plan's code samples.
- `pickFileToOpen`/`pickFileToSave` moved to `src/io/dialogs.ts` instead of being in a command file (they wrap dialogs, not Rust commands).

## Carry-forward TODOs

- The `remountAndRun` pattern in `App.tsx` uses the `Result<void, KnotError>` type. If the pattern changes in later phases, revisit the generic type signature.
- `newDoc()` was changed from synchronous to async (returns `Promise<Result<void, KnotError>>`). This is slightly more overhead but consistent with the contract.

## Verification

| Gate | Result |
|---|---|
| `cargo test` | 11 passed |
| `pnpm test` | 32 passed |
| `pnpm typecheck` | clean |
| `pnpm lint` | clean |
| `cargo clippy -- -D warnings` | clean |
| `cargo fmt --check` | clean |
| `pnpm tauri build --no-bundle` | success |
