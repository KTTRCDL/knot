# KNOT Command Contract

This document defines the contract every Tauri command in KNOT follows. The contract was introduced in M2 (Phase 1) as the foundation for an eventual `knot-mcp` MCP server (post-v0.1.0).

## Contract rules

1. **Every command has a `*Input` struct and a `*Output` struct.** No raw primitives in command signatures.
2. **Every command returns `Result<Output, KnotError>`** -- never bare `Output` or `Result<Output, String>`.
3. **`KnotError` is the single error enum** (defined in `src-tauri/src/error.rs`). Tagged with `#[serde(tag = "kind")]` so the frontend can pattern-match.
4. **Frontend wrappers live in `src/io/<commandName>.ts`** and return `Promise<Result<Output, KnotError>>`. They never throw -- unexpected error shapes are folded into `KnotError.IoError`.
5. **No `panic!` in normal paths.** All conversions lift through `From` impls into `KnotError`.

## KnotError variants

| Variant | When | Frontend UX |
|---|---|---|
| `NotFound { path }` | File / resource does not exist | "File not found: {path}" |
| `PermissionDenied { path }` | OS denied access | "KNOT doesn't have permission to access {path}." |
| `InvalidInput { reason }` | Input failed validation in the command | "{label} failed: {reason}" |
| `IoError { reason }` | Any other IO failure | "{label} failed: {reason}" |

## Commands

### `read_file`

- **Input:** `{ path: String }`
- **Output:** `{ content: String }`
- **Errors:** `NotFound` · `PermissionDenied` · `IoError`
- **Side effects:** reads from disk; no writes
- **MCP-readiness:** pure read, safe to expose

### `write_file_atomic`

- **Input:** `{ path: String, content: String }`
- **Output:** `{ bytes_written: u64 }`
- **Errors:** `InvalidInput` (missing parent dir) · `PermissionDenied` · `IoError`
- **Side effects:** writes via sibling temp + rename
- **MCP-readiness:** writing tool; gate behind explicit permission in the eventual MCP layer

### `file_exists`

- **Input:** `{ path: String }`
- **Output:** `{ exists: bool }`
- **Errors:** none in practice (returns `exists: false` for missing paths)
- **Side effects:** none
- **MCP-readiness:** pure read

### `set_window_background`
- **Input:** `{ color: String }` -- hex `#RRGGBB` or `#RRGGBBAA`
- **Output:** `{}`
- **Errors:** `InvalidInput` (malformed hex) . `IoError` (window not found / native fail)
- **Side effects:** updates Tauri main window background color
- **MCP-readiness:** low-risk; expose as styling tool

### `list_themes`
- **Input:** `{}`
- **Output:** `{ themes: [{ id, name, kind }] }`
- **Errors:** none in practice
- **Side effects:** scans `~/Library/Application Support/knot/themes/` for `.css` files
- **MCP-readiness:** pure read, safe to expose

### `read_theme_css`
- **Input:** `{ id: String }` -- theme ID (e.g. `user-mytheme`)
- **Output:** `{ css: String }` -- empty string for built-in themes
- **Errors:** `NotFound` (unknown theme id) . `IoError` (read failure)
- **Side effects:** reads CSS from disk; no writes
- **MCP-readiness:** pure read, safe to expose

### `start_theme_watcher`
- **Input:** `{}`
- **Output:** `{}`
- **Errors:** `IoError` (cannot create themes dir / start watcher)
- **Side effects:** spawns a background thread using `notify` crate; emits `theme-list-changed` Tauri event on filesystem changes in the themes directory (250 ms debounce)
- **MCP-readiness:** fire-and-forget; no MCP exposure needed (app-internal)

### `get_app_info`
- **Input:** `{}`
- **Output:** `{ version: String, build_profile: String }`
- **Errors:** none in practice
- **Side effects:** none; reads compile-time constants and compile-time cfg flags
- **MCP-readiness:** pure introspection, safe to expose
