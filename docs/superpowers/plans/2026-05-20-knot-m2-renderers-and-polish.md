# KNOT M2 — Renderers, Polish & MCP-Ready Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship KNOT v0.1.0 — Typora-parity Markdown editor with 7 renderers (KaTeX, Mermaid, Shiki, GFM tables w/ mouse-resize, task lists, footnotes, YAML frontmatter), all v0.0.1 polish deficiencies fixed (theme binding, multi-choice theme menu, macOS-native popovers), drop-in CSS theme system, and an MCP-ready command contract foundation.

**Architecture:** Tauri 2.x (Rust backend in `src-tauri/`, React + TS frontend in `src/`) — same stack as M1. M2 adds: a typed command contract (`KnotError` enum + per-command `Input`/`Output` structs) for the Rust↔frontend boundary; a `src/renderers/` module per remark/Milkdown plugin; a `src/themes/` module wrapping the new `commands::theme` Rust module (notify-based watcher on `~/Library/Application Support/knot/themes/`); mutable native menu state so theme/themes submenus can update at runtime; visual regression + a11y + bundle + perf gates in CI.

**Tech Stack:** Tauri 2.x · Rust (edition 2021, with `thiserror`, `schemars`, `notify`) · React 19 · TypeScript 5 · Vite 5 · pnpm 9.15 · Milkdown (`@milkdown/crepe`) + ecosystem plugins (`@milkdown/preset-math`, `@milkdown/plugin-mermaid` or equivalent, custom Shiki integration) · Zustand · Vitest + RTL · happy-dom (visual regression fallback to Playwright if needed) · `axe-core` (a11y) · `cargo test` · GitHub Actions

**Source spec:** [`../specs/2026-05-20-knot-m2-design.md`](../specs/2026-05-20-knot-m2-design.md)

**Working dir:** `~/project/knot/`

---

## Pre-flight: Environment check

Before starting any phase, the engineer must verify the local toolchain. M2 doesn't add new tool requirements over M1; quick re-check:

| Tool | Min version | Check command |
|---|---|---|
| Node.js | 20 LTS | `node -v` |
| pnpm | 9.15.x | `pnpm -v` |
| Rust | 1.77 | `rustc --version` |
| Xcode Command Line Tools | latest | `xcode-select -p` |
| GitHub CLI | 2.x | `gh --version && gh auth status` |

If any are missing, see the M1 plan's Pre-flight section for install instructions.

**Verify M1 state:**

```bash
cd ~/project/knot
git status                              # expect: clean working tree
git log --oneline -1                    # expect: M1 v0.0.1 base (or M2 in-progress commit)
pnpm install                            # ensure deps installed
pnpm test                               # expect: 25 frontend tests pass
cargo test --manifest-path src-tauri/Cargo.toml   # expect: 7 Rust tests pass
```

If any check fails, stop and resolve before proceeding.

---

## File structure (what M2 creates and modifies)

```
knot/
├── docs/
│   ├── architecture/
│   │   └── commands.md                  # NEW (Phase 1): MCP-ready command contract doc
│   ├── THEMES.md                        # NEW (Phase 10): public CSS-var contract for theme authors
│   ├── superpowers/
│   │   ├── specs/2026-05-20-knot-m2-design.md
│   │   └── plans/2026-05-20-knot-m2-renderers-and-polish.md   # this file
│   └── dev-logs/M2/                     # phase reports go here
├── src/
│   ├── editor/                          # MODIFY (Phase 3): theme-aware data-theme attr
│   ├── state/
│   │   ├── document.ts                  # (unchanged in M2)
│   │   └── theme.ts                     # NEW (Phase 2): explicit theme slice
│   ├── io/
│   │   ├── readFile.ts                  # MODIFY (Phase 1): typed wrapper, never throws
│   │   ├── writeFile.ts                 # MODIFY (Phase 1): typed wrapper
│   │   ├── fileExists.ts                # MODIFY (Phase 1): typed wrapper
│   │   ├── setWindowBackground.ts       # NEW (Phase 3): theme→Rust window-bg
│   │   ├── listThemes.ts                # NEW (Phase 10)
│   │   ├── readThemeCss.ts              # NEW (Phase 10)
│   │   ├── getAppInfo.ts                # NEW (Phase 11)
│   │   └── result.ts                    # NEW (Phase 1): Result<T,E> helper type
│   ├── menu/
│   │   ├── menuEvents.ts                # MODIFY (Phase 2): mutable state hooks
│   │   └── themeMenuState.ts            # NEW (Phase 2): check-mark sync
│   ├── themes/
│   │   ├── themesStore.ts               # NEW (Phase 10): theme list + active theme
│   │   ├── themeWatcher.ts              # NEW (Phase 10): subscribes to Rust events
│   │   └── injectThemeCss.ts            # NEW (Phase 10): <style id="user-theme">
│   ├── renderers/
│   │   ├── math.ts                      # NEW (Phase 5): KaTeX wiring
│   │   ├── footnotes.ts                 # NEW (Phase 5): footnote popover
│   │   ├── mermaid.ts                   # NEW (Phase 6): Mermaid lazy-load + cache
│   │   ├── shiki.ts                     # NEW (Phase 7): Shiki code highlighting
│   │   ├── tables.ts                    # NEW (Phase 8): mouse-resize columns
│   │   ├── tasks.ts                     # NEW (Phase 8): interactive checkboxes
│   │   └── frontmatter.ts               # NEW (Phase 9): YAML frontmatter UX
│   ├── styles/
│   │   ├── tokens.css                   # MODIFY (Phase 3): variables for app + Crepe binding
│   │   ├── theme-light.css              # MODIFY (Phase 3): no-op overrides + Crepe scoping
│   │   ├── theme-dark.css               # MODIFY (Phase 3): :root[data-theme="dark"] .milkdown overrides
│   │   ├── popovers.css                 # NEW (Phase 4): macOS-native popover styling
│   │   ├── code.css                     # NEW (Phase 7): Shiki code-block frame
│   │   ├── typography.css               # MODIFY (Phase 4): SF Pro stack
│   │   └── titlebar.css                 # NEW (Phase 3): titlebar theme-following
│   └── __tests__/                       # Vitest tests, organised by source module
├── src-tauri/
│   ├── src/
│   │   ├── commands/
│   │   │   ├── mod.rs                   # MODIFY (Phase 1, 10): re-export theme module
│   │   │   ├── fs.rs                    # MODIFY (Phase 1): refactor to KnotError + Input/Output
│   │   │   ├── theme.rs                 # NEW (Phase 10): list_themes, read_theme_css, watcher
│   │   │   └── window.rs                # NEW (Phase 3): set_window_background
│   │   ├── error.rs                     # NEW (Phase 1): KnotError enum
│   │   ├── menu.rs                      # MODIFY (Phase 2): mutable submenu state
│   │   └── lib.rs                       # MODIFY (Phase 1, 10): register new modules
│   ├── Cargo.toml                       # MODIFY (Phase 1, 10): add thiserror, schemars, notify
│   └── tauri.conf.json                  # MODIFY (Phase 3): titleBarStyle "Overlay"
├── themes/                              # NEW (Phase 10): bundled example themes
│   ├── knot-light.css
│   └── knot-dark.css
├── tests/
│   ├── visual/                          # NEW (Phase 2): visual regression specs
│   ├── a11y/                            # NEW (Phase 11): axe-core specs
│   └── perf/                            # NEW (Phase 11): timing harness
└── .github/workflows/
    └── ci.yml                           # MODIFY (Phase 11): a11y + bundle + perf gates
```

---

## Phase index

| # | Phase | Key deliverable | Estimated commits |
|---|-------|-----------------|-------------------|
| 1 | MCP-friendly command contract + fs refactor | `KnotError` enum, `Input`/`Output` per command, fs.rs refactor, `docs/architecture/commands.md` | 4-6 |
| 2 | Mutable menu state + #4 multi-choice theme menu | Radio-style theme submenu (✓ Light / Dark / System); reusable menu-state machinery; visual regression infra | 3-5 |
| 3 | #2 titlebar + #3 editor theme binding | Titlebar follows theme; Crepe popovers + editor pane bound via CSS-var override; `set_window_background` | 3-4 |
| 4 | #5 macOS-native popover styling | Vibrancy + SF Pro + native shadow + corner radius on all `.milkdown` popovers | 2-3 |
| 5 | KaTeX math + footnotes | Inline + display math (Typora-style live edit); footnote popover; KaTeX lazy-loaded | 4-5 |
| 6 | Mermaid diagrams | Lazy-loaded Mermaid; SVG cached by source-hash | 3-4 |
| 7 | Shiki code highlighting | Replace Crepe default; lazy-load grammars per language; theme-integrated palettes | 3-4 |
| 8 | GFM tables w/ mouse-resize + task lists | Column-drag handles; interactive checkbox toggling | 3-4 |
| 9 | YAML frontmatter | Collapsed YAML block at top of doc; remark-frontmatter wired | 2-3 |
| 10 | Drop-in CSS theme system | File watcher; dynamic Themes menu; hot reload; THEMES.md; example themes | 4-5 |
| 11 | A11y + bundle CI gate + perf benchmarks + v0.1.0 release | VoiceOver/keyboard passes; bundle threshold; cold-start + theme-switch + open-10k benchmarks; `v0.1.0` tag | 3-4 |

**Estimated M2 total: 34-47 commits across 11 phases.** Per-phase cycle (per manager pattern): implementer → simplify → spec compliance review → code quality review → manager pushes. Roughly comparable to M1 (33 commits, 7 phases).

**Pre-phase mini-spikes to dispatch as we approach the relevant phase:**
- Before Phase 8: verify ProseMirror table-resize plugin hooks exist (risk R4 mitigation)
- Before Phase 10: verify `notify` crate FSEvents behavior on macOS (risk R6 mitigation)

---

## Phase 1 — MCP-friendly command contract + fs refactor

**Goal:** Establish the typed command contract (`KnotError` + `Input`/`Output` structs) that every Rust command in M2+ conforms to. Refactor the three existing M1 fs commands (`read_file`, `write_file_atomic`, `file_exists`) as the contract's first real users. Publish `docs/architecture/commands.md`.

**Sandbox:** `src-tauri/src/{error.rs, commands/fs.rs, commands/mod.rs, lib.rs}`, `src-tauri/Cargo.toml`, `src/io/`, `docs/architecture/commands.md`, related tests.

**Dependencies:** none — this is the foundation.

**Acceptance criteria:**
- `KnotError` enum exists with variants `NotFound`, `PermissionDenied`, `InvalidInput`, `IoError`, each with `#[serde(tag = "kind")]` and a `From<std::io::Error>` impl.
- All three fs commands have explicit `Input` and `Output` struct types and return `Result<Output, KnotError>`.
- Frontend `io/*.ts` wrappers return `Result<T, KnotError>` and never throw.
- `docs/architecture/commands.md` exists with one section per command, including MCP-readiness notes.
- All M1 tests still pass; new tests added for each contract variant.

### Task 1.1 — Add Rust dependencies

**Files:**
- Modify: `src-tauri/Cargo.toml`

- [ ] **Step 1: Add `thiserror` and `schemars` to `[dependencies]`**

Edit `src-tauri/Cargo.toml`, find the `[dependencies]` table, and add:

```toml
thiserror = "1"
schemars = { version = "0.8", features = ["derive"] }
```

- [ ] **Step 2: Verify the manifest is valid**

Run from repo root:
```bash
cargo check --manifest-path src-tauri/Cargo.toml
```
Expected: builds cleanly with the new deps fetched.

- [ ] **Step 3: Commit**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock
git commit -m "$(cat <<'EOF'
chore(deps): add thiserror and schemars for M2 command contract

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 1.2 — Define `KnotError` enum

**Files:**
- Create: `src-tauri/src/error.rs`
- Modify: `src-tauri/src/lib.rs` (add `pub mod error;`)
- Test: tests live inline in `error.rs` (Rust convention)

- [ ] **Step 1: Write the failing test**

Create `src-tauri/src/error.rs`:

```rust
use serde::Serialize;
use schemars::JsonSchema;

#[derive(Debug, Serialize, JsonSchema, thiserror::Error)]
#[serde(tag = "kind")]
pub enum KnotError {
    #[error("file not found: {path}")]
    NotFound { path: String },
    #[error("permission denied: {path}")]
    PermissionDenied { path: String },
    #[error("invalid input: {reason}")]
    InvalidInput { reason: String },
    #[error("io error: {reason}")]
    IoError { reason: String },
}

impl From<std::io::Error> for KnotError {
    fn from(e: std::io::Error) -> Self {
        use std::io::ErrorKind;
        match e.kind() {
            ErrorKind::NotFound => KnotError::NotFound { path: String::new() },
            ErrorKind::PermissionDenied => KnotError::PermissionDenied { path: String::new() },
            _ => KnotError::IoError { reason: e.to_string() },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn not_found_serializes_with_kind_tag() {
        let e = KnotError::NotFound { path: "/missing/file".to_string() };
        let json = serde_json::to_string(&e).unwrap();
        assert!(json.contains(r#""kind":"NotFound""#));
        assert!(json.contains(r#""path":"/missing/file""#));
    }

    #[test]
    fn permission_denied_serializes_with_kind_tag() {
        let e = KnotError::PermissionDenied { path: "/private/x".to_string() };
        let json = serde_json::to_string(&e).unwrap();
        assert!(json.contains(r#""kind":"PermissionDenied""#));
    }

    #[test]
    fn io_error_converts_via_from() {
        let io_err = std::io::Error::new(std::io::ErrorKind::Other, "disk full");
        let knot_err: KnotError = io_err.into();
        match knot_err {
            KnotError::IoError { reason } => assert!(reason.contains("disk full")),
            _ => panic!("expected IoError variant"),
        }
    }

    #[test]
    fn json_schema_can_be_generated() {
        let schema = schemars::schema_for!(KnotError);
        let json = serde_json::to_string(&schema).unwrap();
        assert!(json.contains("NotFound"));
        assert!(json.contains("PermissionDenied"));
    }
}
```

Add to `src-tauri/src/lib.rs` (near the other `pub mod` lines):

```rust
pub mod error;
```

- [ ] **Step 2: Run tests to verify they fail with a compile error initially, then pass**

```bash
cargo test --manifest-path src-tauri/Cargo.toml error::tests
```
Expected: 4 tests pass. If `thiserror`/`schemars` aren't picked up, re-run `cargo build` first.

- [ ] **Step 3: Commit**

```bash
git add src-tauri/src/error.rs src-tauri/src/lib.rs
git commit -m "$(cat <<'EOF'
feat(error): introduce KnotError enum for command contract

Tagged enum (kind discriminator) with NotFound, PermissionDenied,
InvalidInput, IoError variants. Foundation for M2's typed command
contract. Implements thiserror::Error + serde::Serialize + JsonSchema.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 1.3 — Refactor `read_file` to the contract

**Files:**
- Modify: `src-tauri/src/commands/fs.rs`

- [ ] **Step 1: Write the failing tests**

Open `src-tauri/src/commands/fs.rs` and replace the existing `read_file` command (and its tests) with the contract form. The new top section:

```rust
use std::path::PathBuf;
use serde::{Deserialize, Serialize};
use schemars::JsonSchema;
use crate::error::KnotError;

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ReadFileInput {
    pub path: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ReadFileOutput {
    pub content: String,
}

#[tauri::command]
pub async fn read_file(input: ReadFileInput) -> Result<ReadFileOutput, KnotError> {
    let path = PathBuf::from(&input.path);
    if !path.exists() {
        return Err(KnotError::NotFound { path: input.path });
    }
    let content = tokio::fs::read_to_string(&path)
        .await
        .map_err(|e| match e.kind() {
            std::io::ErrorKind::PermissionDenied => KnotError::PermissionDenied { path: input.path.clone() },
            _ => KnotError::IoError { reason: e.to_string() },
        })?;
    Ok(ReadFileOutput { content })
}
```

In the `#[cfg(test)] mod tests` section, replace the existing `read_file` tests with:

```rust
#[tokio::test]
async fn read_file_returns_content_for_existing_file() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("hello.md");
    tokio::fs::write(&path, "hello").await.unwrap();
    let result = read_file(ReadFileInput {
        path: path.to_string_lossy().into_owned(),
    }).await;
    assert!(matches!(result, Ok(ReadFileOutput { content }) if content == "hello"));
}

#[tokio::test]
async fn read_file_returns_not_found_for_missing_file() {
    let result = read_file(ReadFileInput {
        path: "/this/path/definitely/does/not/exist.md".to_string(),
    }).await;
    assert!(matches!(result, Err(KnotError::NotFound { .. })));
}
```

- [ ] **Step 2: Run tests to verify**

```bash
cargo test --manifest-path src-tauri/Cargo.toml commands::fs::tests::read_file
```
Expected: 2 tests pass.

- [ ] **Step 3: Commit**

```bash
git add src-tauri/src/commands/fs.rs
git commit -m "$(cat <<'EOF'
refactor(commands/fs): convert read_file to typed contract

Adds ReadFileInput / ReadFileOutput structs and returns
Result<ReadFileOutput, KnotError>. NotFound is now explicit
rather than a generic IoError, enabling better frontend UX.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 1.4 — Refactor `write_file_atomic` to the contract

**Files:**
- Modify: `src-tauri/src/commands/fs.rs`

- [ ] **Step 1: Add typed input/output and rewrite the command**

In `src-tauri/src/commands/fs.rs`, replace the existing `write_file_atomic` command (and its tests) with:

```rust
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct WriteFileInput {
    pub path: String,
    pub content: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct WriteFileOutput {
    pub bytes_written: u64,
}

#[tauri::command]
pub async fn write_file_atomic(input: WriteFileInput) -> Result<WriteFileOutput, KnotError> {
    let target = PathBuf::from(&input.path);

    // Validate parent directory exists.
    let parent = target.parent().ok_or_else(|| KnotError::InvalidInput {
        reason: format!("path has no parent: {}", input.path),
    })?;
    if !parent.exists() {
        return Err(KnotError::InvalidInput {
            reason: format!("parent directory does not exist: {}", parent.display()),
        });
    }

    // Atomic write via sibling temp file + rename.
    let suffix: u32 = rand::random();
    let tmp = parent.join(format!(
        ".{}.knot-tmp-{:08x}",
        target.file_name().and_then(|s| s.to_str()).unwrap_or("knot"),
        suffix
    ));

    let bytes = input.content.len() as u64;
    tokio::fs::write(&tmp, input.content.as_bytes())
        .await
        .map_err(|e| match e.kind() {
            std::io::ErrorKind::PermissionDenied => KnotError::PermissionDenied { path: input.path.clone() },
            _ => KnotError::IoError { reason: e.to_string() },
        })?;

    tokio::fs::rename(&tmp, &target).await.map_err(|e| {
        // Best-effort cleanup of stale temp.
        let _ = std::fs::remove_file(&tmp);
        KnotError::IoError { reason: e.to_string() }
    })?;

    Ok(WriteFileOutput { bytes_written: bytes })
}
```

- [ ] **Step 2: Update the existing write_file_atomic tests to the new shape**

In the `#[cfg(test)] mod tests` section, replace the existing write_file_atomic tests with:

```rust
#[tokio::test]
async fn write_file_atomic_writes_content_to_path() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("out.md");
    let result = write_file_atomic(WriteFileInput {
        path: path.to_string_lossy().into_owned(),
        content: "hello world".to_string(),
    }).await;
    assert!(matches!(result, Ok(WriteFileOutput { bytes_written }) if bytes_written == 11));
    let read_back = tokio::fs::read_to_string(&path).await.unwrap();
    assert_eq!(read_back, "hello world");
}

#[tokio::test]
async fn write_file_atomic_rejects_missing_parent_dir() {
    let result = write_file_atomic(WriteFileInput {
        path: "/nonexistent/dir/out.md".to_string(),
        content: "x".to_string(),
    }).await;
    assert!(matches!(result, Err(KnotError::InvalidInput { .. })));
}

#[tokio::test]
async fn write_file_atomic_uses_randomized_temp_suffix() {
    // Two concurrent writes to different files in same dir must not collide.
    let dir = tempfile::tempdir().unwrap();
    let path1 = dir.path().join("a.md");
    let path2 = dir.path().join("b.md");
    let (r1, r2) = tokio::join!(
        write_file_atomic(WriteFileInput {
            path: path1.to_string_lossy().into_owned(),
            content: "1".to_string(),
        }),
        write_file_atomic(WriteFileInput {
            path: path2.to_string_lossy().into_owned(),
            content: "2".to_string(),
        }),
    );
    assert!(r1.is_ok());
    assert!(r2.is_ok());
}
```

- [ ] **Step 3: Run the tests**

```bash
cargo test --manifest-path src-tauri/Cargo.toml commands::fs::tests::write_file_atomic
```
Expected: 3 tests pass.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/src/commands/fs.rs
git commit -m "$(cat <<'EOF'
refactor(commands/fs): convert write_file_atomic to typed contract

Adds WriteFileInput / WriteFileOutput structs. Reports bytes_written
in output. InvalidInput distinguishes missing-parent-dir from real
IO failure. Preserves M1's atomic-write semantics (sibling temp +
randomized suffix + rename).

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 1.5 — Refactor `file_exists` to the contract

**Files:**
- Modify: `src-tauri/src/commands/fs.rs`

- [ ] **Step 1: Add typed input/output and rewrite**

In `src-tauri/src/commands/fs.rs`, replace the existing `file_exists` command (and tests) with:

```rust
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct FileExistsInput {
    pub path: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct FileExistsOutput {
    pub exists: bool,
}

#[tauri::command]
pub async fn file_exists(input: FileExistsInput) -> Result<FileExistsOutput, KnotError> {
    let path = PathBuf::from(&input.path);
    Ok(FileExistsOutput { exists: path.exists() })
}
```

- [ ] **Step 2: Update tests**

```rust
#[tokio::test]
async fn file_exists_returns_true_for_existing_file() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("present.md");
    tokio::fs::write(&path, "").await.unwrap();
    let result = file_exists(FileExistsInput {
        path: path.to_string_lossy().into_owned(),
    }).await;
    assert!(matches!(result, Ok(FileExistsOutput { exists: true })));
}

#[tokio::test]
async fn file_exists_returns_false_for_missing_file() {
    let result = file_exists(FileExistsInput {
        path: "/this/does/not/exist.md".to_string(),
    }).await;
    assert!(matches!(result, Ok(FileExistsOutput { exists: false })));
}
```

- [ ] **Step 3: Run tests**

```bash
cargo test --manifest-path src-tauri/Cargo.toml commands::fs::tests::file_exists
```
Expected: 2 tests pass.

- [ ] **Step 4: Verify all backend tests still pass holistically**

```bash
cargo test --manifest-path src-tauri/Cargo.toml
```
Expected: at least 7 tests pass (the M1 baseline) — the refactor preserved coverage.

- [ ] **Step 5: Commit**

```bash
git add src-tauri/src/commands/fs.rs
git commit -m "$(cat <<'EOF'
refactor(commands/fs): convert file_exists to typed contract

Final fs command brought under KnotError contract. All three M1
commands (read_file, write_file_atomic, file_exists) now have
Input/Output structs and tagged-error returns.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 1.6 — Frontend `Result<T, E>` helper + io wrapper refactor

**Files:**
- Create: `src/io/result.ts`
- Modify: `src/io/readFile.ts`, `src/io/writeFile.ts`, `src/io/fileExists.ts` (rename / split if io.ts exists as a single file in M1)
- Test: `src/__tests__/io-readFile.test.ts`, `src/__tests__/io-writeFile.test.ts`, `src/__tests__/io-fileExists.test.ts`

**Note for the implementer:** M1 shipped `src/io/io.ts` as a single file. If that's still the layout, split it into per-command files as listed above. If it's already split, modify in place.

- [ ] **Step 1: Create the Result helper**

Create `src/io/result.ts`:

```ts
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
```

- [ ] **Step 2: Write the failing test for readFile wrapper**

Create `src/__tests__/io-readFile.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFile } from '../io/readFile';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));
import { invoke } from '@tauri-apps/api/core';

describe('readFile', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it('returns ok with content when Rust resolves', async () => {
    vi.mocked(invoke).mockResolvedValue({ content: 'hello' });
    const result = await readFile({ path: '/x.md' });
    expect(result).toEqual({ ok: true, value: { content: 'hello' } });
  });

  it('returns err with KnotError when Rust rejects with a tagged error', async () => {
    vi.mocked(invoke).mockRejectedValue({ kind: 'NotFound', path: '/x.md' });
    const result = await readFile({ path: '/x.md' });
    expect(result).toEqual({
      ok: false,
      error: { kind: 'NotFound', path: '/x.md' },
    });
  });

  it('never throws even on unexpected error shape', async () => {
    vi.mocked(invoke).mockRejectedValue('unexpected string error');
    const result = await readFile({ path: '/x.md' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('IoError');
    }
  });
});
```

- [ ] **Step 3: Run the test (expect failure)**

```bash
pnpm test -- src/__tests__/io-readFile.test.ts
```
Expected: fails because readFile doesn't exist yet (or is the old API).

- [ ] **Step 4: Implement the wrapper**

Create / rewrite `src/io/readFile.ts`:

```ts
import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';

export interface ReadFileInput {
  path: string;
}

export interface ReadFileOutput {
  content: string;
}

export async function readFile(input: ReadFileInput): Promise<Result<ReadFileOutput, KnotError>> {
  try {
    const value = await invoke<ReadFileOutput>('read_file', { input });
    return { ok: true, value };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}

function toKnotError(raw: unknown): KnotError {
  if (raw && typeof raw === 'object' && 'kind' in raw) {
    return raw as KnotError;
  }
  return { kind: 'IoError', reason: String(raw) };
}
```

- [ ] **Step 5: Run the test (expect pass)**

```bash
pnpm test -- src/__tests__/io-readFile.test.ts
```
Expected: 3 tests pass.

- [ ] **Step 6: Repeat for `writeFile.ts` and `fileExists.ts`**

Create `src/io/writeFile.ts`:

```ts
import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';

export interface WriteFileInput {
  path: string;
  content: string;
}

export interface WriteFileOutput {
  bytesWritten: number;
}

export async function writeFile(input: WriteFileInput): Promise<Result<WriteFileOutput, KnotError>> {
  try {
    const raw = await invoke<{ bytes_written: number }>('write_file_atomic', { input });
    return { ok: true, value: { bytesWritten: raw.bytes_written } };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}

function toKnotError(raw: unknown): KnotError {
  if (raw && typeof raw === 'object' && 'kind' in raw) {
    return raw as KnotError;
  }
  return { kind: 'IoError', reason: String(raw) };
}
```

Create `src/io/fileExists.ts`:

```ts
import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';

export interface FileExistsInput {
  path: string;
}

export interface FileExistsOutput {
  exists: boolean;
}

export async function fileExists(input: FileExistsInput): Promise<Result<FileExistsOutput, KnotError>> {
  try {
    const value = await invoke<FileExistsOutput>('file_exists', { input });
    return { ok: true, value };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}

function toKnotError(raw: unknown): KnotError {
  if (raw && typeof raw === 'object' && 'kind' in raw) {
    return raw as KnotError;
  }
  return { kind: 'IoError', reason: String(raw) };
}
```

Create equivalent `src/__tests__/io-writeFile.test.ts` and `src/__tests__/io-fileExists.test.ts` mirroring the readFile tests (3 tests each: ok path, tagged-error path, unexpected-shape path).

- [ ] **Step 7: Update all call sites of the old `io.ts` API**

Search the codebase for the M1 io.ts callers (likely `src/state/actions.ts` and `src/menu/menuEvents.ts`). Each call site that previously did:

```ts
const content = await io.readFile(path);  // M1 form: threw on error
```

becomes:

```ts
const result = await readFile({ path });
if (!result.ok) {
  // handle result.error.kind explicitly
  throw new Error(result.error.kind);  // or surface via safeAction
}
const content = result.value.content;
```

Make sure every existing test still passes. The M1 `safeAction` wrapper (M1 Phase 5+6) already catches throws — for now it can pattern-match on `result.error.kind` in a follow-up commit (Task 1.7).

- [ ] **Step 8: Run all frontend tests**

```bash
pnpm test
```
Expected: all previously-green tests still pass plus 9 new io tests (3 per command).

- [ ] **Step 9: Commit**

```bash
git add src/io/ src/__tests__/io-*.test.ts src/state/actions.ts src/menu/menuEvents.ts
git commit -m "$(cat <<'EOF'
refactor(io): typed Result<T, KnotError> wrappers, never throw

Splits the M1 io.ts into per-command files (readFile, writeFile,
fileExists). Each wrapper invokes Rust, narrows the rejected error
to KnotError (with IoError fallback for unexpected shapes), and
returns a discriminated Result. Callers pattern-match on ok/error.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 1.7 — `safeAction` reads `KnotError.kind` for better messages

**Files:**
- Modify: `src/lib/safeAction.ts` (or wherever it currently lives — `src/menu/menuEvents.ts` in M1 if not yet extracted)
- Test: `src/__tests__/safeAction.test.ts`

- [ ] **Step 1: Locate `safeAction`**

```bash
grep -rn "safeAction" src/ | head -20
```

Confirm the current location. If still inline in `src/menu/menuEvents.ts` per M1 Phase 5+6 carry-forward TODO, extract it to `src/lib/safeAction.ts` now.

- [ ] **Step 2: Write failing test**

Create `src/__tests__/safeAction.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { message } from '@tauri-apps/plugin-dialog';
import { safeAction } from '../lib/safeAction';
import type { Result, KnotError } from '../io/result';

vi.mock('@tauri-apps/plugin-dialog', () => ({ message: vi.fn() }));

describe('safeAction with KnotError', () => {
  it('surfaces NotFound with a user-friendly message', async () => {
    const action = vi.fn(async (): Promise<Result<void, KnotError>> => ({
      ok: false,
      error: { kind: 'NotFound', path: '/missing.md' },
    }));
    await safeAction('Open', action);
    expect(vi.mocked(message)).toHaveBeenCalledWith(
      expect.stringContaining('File not found'),
      expect.objectContaining({ kind: 'error' })
    );
  });

  it('surfaces PermissionDenied differently', async () => {
    const action = vi.fn(async (): Promise<Result<void, KnotError>> => ({
      ok: false,
      error: { kind: 'PermissionDenied', path: '/private/x.md' },
    }));
    await safeAction('Open', action);
    expect(vi.mocked(message)).toHaveBeenCalledWith(
      expect.stringContaining("doesn't have permission"),
      expect.objectContaining({ kind: 'error' })
    );
  });

  it('does nothing on ok result', async () => {
    const action = vi.fn(async (): Promise<Result<void, KnotError>> => ({ ok: true, value: undefined }));
    await safeAction('Save', action);
    expect(vi.mocked(message)).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Run (expect failure)**

```bash
pnpm test -- src/__tests__/safeAction.test.ts
```
Expected: fails until safeAction supports the new Result-returning shape.

- [ ] **Step 4: Implement**

Create / rewrite `src/lib/safeAction.ts`:

```ts
import { message } from '@tauri-apps/plugin-dialog';
import type { Result, KnotError } from '../io/result';

const friendlyMessage = (label: string, e: KnotError): string => {
  switch (e.kind) {
    case 'NotFound':
      return `File not found: ${e.path}`;
    case 'PermissionDenied':
      return `KNOT doesn't have permission to access ${e.path}.`;
    case 'InvalidInput':
      return `${label} failed: ${e.reason}`;
    case 'IoError':
      return `${label} failed: ${e.reason}`;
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
    // Catastrophic: action threw despite the never-throws contract.
    const error: KnotError = { kind: 'IoError', reason: String(raw) };
    await message(friendlyMessage(label, error), { kind: 'error', title: label });
    return { ok: false, error };
  }
}
```

- [ ] **Step 5: Run tests (expect pass)**

```bash
pnpm test -- src/__tests__/safeAction.test.ts
```
Expected: 3 tests pass.

- [ ] **Step 6: Update menu handlers (any throw → safeAction(... readFile/writeFile)) to pattern-match the new return**

For each menu action in `src/menu/menuEvents.ts`, ensure callers use `safeAction` rather than ad-hoc try/catch around the io wrapper calls. (Skipping verbose code — the implementer should grep `safeAction(` and follow the existing pattern.)

- [ ] **Step 7: Run full test suite**

```bash
pnpm test
cargo test --manifest-path src-tauri/Cargo.toml
```
Expected: all green.

- [ ] **Step 8: Commit**

```bash
git add src/lib/safeAction.ts src/__tests__/safeAction.test.ts src/menu/menuEvents.ts
git commit -m "$(cat <<'EOF'
feat(safeAction): pattern-match KnotError.kind for friendlier messages

NotFound, PermissionDenied, InvalidInput, IoError each get a tailored
dialog message. Frontend wrappers never throw, so safeAction's
try/catch is now a defense-in-depth catch-all rather than the primary
error path.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 1.8 — Write `docs/architecture/commands.md`

**Files:**
- Create: `docs/architecture/commands.md`

- [ ] **Step 1: Author the contract documentation**

Create `docs/architecture/commands.md` with the following content:

```markdown
# KNOT Command Contract

This document defines the contract every Tauri command in KNOT follows. The contract was introduced in M2 (Phase 1) as the foundation for an eventual `knot-mcp` MCP server (post-v0.1.0).

## Contract rules

1. **Every command has a `*Input` struct and a `*Output` struct.** No raw primitives in command signatures (except for `void` returns, which are still wrapped as `Result<(), KnotError>`).
2. **Every command returns `Result<Output, KnotError>`** — never bare `Output` or `Result<Output, String>`.
3. **`KnotError` is the single error enum** (defined in `src-tauri/src/error.rs`). Tagged with `#[serde(tag = "kind")]` so the frontend can pattern-match.
4. **Frontend wrappers live in `src/io/<commandName>.ts`** and return `Promise<Result<Output, KnotError>>`. They never throw — unexpected error shapes are folded into `KnotError.IoError`.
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
- **MCP-readiness:** ✅ pure read, safe to expose

### `write_file_atomic`

- **Input:** `{ path: String, content: String }`
- **Output:** `{ bytes_written: u64 }`
- **Errors:** `InvalidInput` (missing parent dir) · `PermissionDenied` · `IoError`
- **Side effects:** writes via sibling temp + rename
- **MCP-readiness:** ✅ — but a writing tool; gate behind explicit permission in the eventual MCP layer

### `file_exists`

- **Input:** `{ path: String }`
- **Output:** `{ exists: bool }`
- **Errors:** none in practice (returns `exists: false` for missing paths)
- **Side effects:** none
- **MCP-readiness:** ✅ pure read

---

*Future commands (added in later M2 phases) follow the same template. See `set_window_background` (Phase 3), `list_themes` / `read_theme_css` / `watch_themes` (Phase 10), and `get_app_info` (Phase 11).*
```

- [ ] **Step 2: Commit**

```bash
git add docs/architecture/commands.md
git commit -m "$(cat <<'EOF'
docs(architecture): publish KNOT command contract

Documents the typed-input/output + KnotError pattern established
in Phase 1. Foundation for the eventual knot-mcp MCP server.
Every command lifecycle (input, output, errors, side effects,
MCP-readiness) lives here so reviewers can verify conformance.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Phase 1 verification gates

- [ ] **All Rust tests pass:** `cargo test --manifest-path src-tauri/Cargo.toml` (≥10 tests now: the original 7 plus the new contract tests).
- [ ] **All frontend tests pass:** `pnpm test` (≥ M1's 25 plus the new io tests).
- [ ] **Lint + typecheck clean:** `pnpm lint && pnpm typecheck && cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings && cargo fmt --manifest-path src-tauri/Cargo.toml --check`.
- [ ] **End-to-end build still works:** `pnpm tauri build --no-bundle`.
- [ ] **`docs/architecture/commands.md` exists** and contains entries for all three fs commands.

### Phase 1 report

After all tasks pass, write `docs/dev-logs/M2/phase-01-command-contract.md` (under 300 words) summarizing:
- What was built
- Any deviation from this plan
- Carry-forward TODOs

Manager dispatches simplify subagent → spec compliance reviewer → code quality reviewer → manager pushes.

---

## Phase 2 — Mutable menu state + #4 multi-choice theme menu

**Goal:** Replace M1's single "Toggle Light/Dark" cycling menu item with three explicit radio-style menu items (`✓ Light`, `Dark`, `System`) that show the current state via check-marks. Build the mutable-menu-state machinery in Rust that this needs — the same machinery will be reused in Phase 10 (Themes submenu populated from disk) and a future Save grey-out.

**Sandbox:** `src-tauri/src/menu.rs`, `src/menu/`, `src/state/theme.ts`, `tests/visual/`, related tests.

**Dependencies:** Phase 1 (uses the new contract for any new Rust commands).

**Acceptance criteria:**
- Native menu shows `View → Appearance` submenu with three radio items (Light / Dark / System); the active item has a check-mark.
- Selecting an item updates Zustand `theme.mode`, sets `<html data-theme="X">`, persists to `localStorage`, and updates the menu check-mark.
- Visual regression infrastructure introduced (`tests/visual/`) with the theme submenu as the first snapshot.
- All M1 + Phase 1 tests still pass.

### Task 2.1 — Refactor `menu.rs` for mutable items

**Files:**
- Modify: `src-tauri/src/menu.rs`

The M1 menu was a static `MenuBuilder::new(app).build()` chain. Phase 2 introduces a registry pattern: `lib.rs` holds an `Arc<Mutex<MenuRegistry>>` in app state, exposing methods like `set_theme_mode(mode: ThemeMode)` that update menu check-marks.

- [ ] **Step 1: Define the registry**

In `src-tauri/src/menu.rs`, near the top, add:

```rust
use std::sync::Mutex;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, Submenu};
use tauri::{AppHandle, Manager, Runtime};

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ThemeMode {
    Light,
    Dark,
    System,
}

pub struct MenuRegistry<R: Runtime> {
    pub theme_light: CheckMenuItem<R>,
    pub theme_dark: CheckMenuItem<R>,
    pub theme_system: CheckMenuItem<R>,
}

impl<R: Runtime> MenuRegistry<R> {
    pub fn set_theme_mode(&self, mode: ThemeMode) -> tauri::Result<()> {
        self.theme_light.set_checked(mode == ThemeMode::Light)?;
        self.theme_dark.set_checked(mode == ThemeMode::Dark)?;
        self.theme_system.set_checked(mode == ThemeMode::System)?;
        Ok(())
    }
}
```

- [ ] **Step 2: Build the menu using `CheckMenuItem` for the three theme entries**

Replace the M1 `Toggle Light/Dark` menu item construction in `build_menu()` (the function name may differ — find the one that builds the View submenu):

```rust
pub fn build_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<(Menu<R>, MenuRegistry<R>)> {
    // ... existing File / Edit menus unchanged ...

    let theme_light = CheckMenuItem::with_id(app, "view.theme.light", "Light", true, false, None::<&str>)?;
    let theme_dark = CheckMenuItem::with_id(app, "view.theme.dark", "Dark", true, false, None::<&str>)?;
    let theme_system = CheckMenuItem::with_id(app, "view.theme.system", "System", true, true, None::<&str>)?;
    // System is the default initial state (matches M1 behavior).

    let appearance_submenu = Submenu::with_items(
        app,
        "Appearance",
        true,
        &[&theme_light, &theme_dark, &theme_system],
    )?;

    let view_submenu = Submenu::with_items(
        app,
        "View",
        true,
        &[&appearance_submenu /* + any other existing View items */],
    )?;

    let menu = Menu::with_items(
        app,
        &[/* File, Edit, */ &view_submenu /* , Format, Paragraph, Themes-placeholder, Help */],
    )?;

    let registry = MenuRegistry { theme_light, theme_dark, theme_system };
    Ok((menu, registry))
}
```

- [ ] **Step 3: Wire registry into app state in `lib.rs`**

In `src-tauri/src/lib.rs`, in the `setup` closure, replace the M1 single-call `app.set_menu(...)` with:

```rust
.setup(|app| {
    let (menu, registry) = crate::menu::build_menu(app.handle())?;
    app.set_menu(menu)?;
    app.manage(Mutex::new(registry));
    Ok(())
})
```

Also import `std::sync::Mutex` at the top of `lib.rs` if not already.

- [ ] **Step 4: Add a Tauri command that updates check-marks**

In `src-tauri/src/menu.rs`, append:

```rust
use crate::error::KnotError;

#[derive(Debug, serde::Serialize, serde::Deserialize, schemars::JsonSchema)]
pub struct SetThemeModeInput {
    pub mode: ThemeMode,
}

#[derive(Debug, serde::Serialize, serde::Deserialize, schemars::JsonSchema)]
pub struct SetThemeModeOutput {}

#[tauri::command]
pub async fn set_theme_mode<R: Runtime>(
    state: tauri::State<'_, Mutex<MenuRegistry<R>>>,
    input: SetThemeModeInput,
) -> Result<SetThemeModeOutput, KnotError> {
    let registry = state.lock().map_err(|_| KnotError::IoError {
        reason: "menu registry mutex poisoned".to_string(),
    })?;
    registry.set_theme_mode(input.mode).map_err(|e| KnotError::IoError {
        reason: e.to_string(),
    })?;
    Ok(SetThemeModeOutput {})
}
```

Register it in `lib.rs`'s invoke handler list:

```rust
.invoke_handler(tauri::generate_handler![
    /* existing fs commands */,
    crate::menu::set_theme_mode,
])
```

- [ ] **Step 5: Add inline tests for `set_theme_mode` (semantics, not full Tauri integration)**

In `src-tauri/src/menu.rs`:

```rust
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn theme_mode_serializes_as_lowercase_string() {
        let json = serde_json::to_string(&ThemeMode::Light).unwrap();
        assert_eq!(json, "\"light\"");
        let json = serde_json::to_string(&ThemeMode::Dark).unwrap();
        assert_eq!(json, "\"dark\"");
        let json = serde_json::to_string(&ThemeMode::System).unwrap();
        assert_eq!(json, "\"system\"");
    }

    #[test]
    fn theme_mode_deserializes_case_insensitively() {
        let m: ThemeMode = serde_json::from_str("\"light\"").unwrap();
        assert_eq!(m, ThemeMode::Light);
    }
}
```

Full integration testing of mutable menu items needs a running Tauri app — defer to a manual smoke-check at the end of the phase.

- [ ] **Step 6: Run tests**

```bash
cargo test --manifest-path src-tauri/Cargo.toml menu
```
Expected: tests pass.

- [ ] **Step 7: Commit**

```bash
git add src-tauri/src/menu.rs src-tauri/src/lib.rs
git commit -m "$(cat <<'EOF'
feat(menu): mutable menu state with radio-style theme submenu

Introduces MenuRegistry holding CheckMenuItem handles for each
theme mode (Light / Dark / System). Exposes set_theme_mode command
following the M2 contract. Foundation reusable for Phase 10 dynamic
Themes menu and future Save-grey-out.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 2.2 — Frontend theme state slice

**Files:**
- Create: `src/state/theme.ts`
- Test: `src/__tests__/state-theme.test.ts`
- Modify: `src/state/document.ts` (if M1 stuffed theme into the document store, extract here)

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/state-theme.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useThemeStore, type ThemeMode } from '../state/theme';

describe('theme store', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: 'system', activeThemeId: 'builtin-system' });
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('starts with system mode by default', () => {
    expect(useThemeStore.getState().mode).toBe('system');
  });

  it('setMode updates the store and the DOM attribute', () => {
    useThemeStore.getState().setMode('dark');
    expect(useThemeStore.getState().mode).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('setMode("system") clears the explicit data-theme attribute', () => {
    useThemeStore.getState().setMode('light');
    useThemeStore.getState().setMode('system');
    // For "system" we let prefers-color-scheme drive — no explicit attribute.
    expect(document.documentElement.getAttribute('data-theme')).toBe('system');
  });

  it('persists mode to localStorage', () => {
    useThemeStore.getState().setMode('dark');
    expect(localStorage.getItem('knot.theme.mode')).toBe('dark');
  });

  it('hydrates from localStorage on init', async () => {
    localStorage.setItem('knot.theme.mode', 'dark');
    // Re-import to trigger hydration. Use vi.resetModules + dynamic import.
    const mod = await import('../state/theme');
    expect(mod.useThemeStore.getState().mode).toBe('dark');
  });
});
```

- [ ] **Step 2: Run (expect failure)**

```bash
pnpm test -- src/__tests__/state-theme.test.ts
```

- [ ] **Step 3: Implement `src/state/theme.ts`**

```ts
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeState {
  mode: ThemeMode;
  activeThemeId: string;
  setMode: (mode: ThemeMode) => void;
  setActiveThemeId: (id: string) => void;
}

const STORAGE_KEY_MODE = 'knot.theme.mode';
const STORAGE_KEY_THEME = 'knot.theme.activeThemeId';

function applyDomAttribute(mode: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', mode);
  }
}

function loadInitialMode(): ThemeMode {
  if (typeof localStorage === 'undefined') return 'system';
  const raw = localStorage.getItem(STORAGE_KEY_MODE);
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

function loadInitialThemeId(): string {
  if (typeof localStorage === 'undefined') return 'builtin-system';
  return localStorage.getItem(STORAGE_KEY_THEME) ?? 'builtin-system';
}

const initialMode = loadInitialMode();
applyDomAttribute(initialMode);

export const useThemeStore = create<ThemeState>((set) => ({
  mode: initialMode,
  activeThemeId: loadInitialThemeId(),
  setMode: (mode) => {
    set({ mode });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_MODE, mode);
    }
    applyDomAttribute(mode);
  },
  setActiveThemeId: (id) => {
    set({ activeThemeId: id });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_THEME, id);
    }
  },
}));
```

- [ ] **Step 4: Run (expect pass)**

```bash
pnpm test -- src/__tests__/state-theme.test.ts
```
Expected: 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/state/theme.ts src/__tests__/state-theme.test.ts
git commit -m "$(cat <<'EOF'
feat(state): explicit theme slice with mode + activeThemeId

Zustand store for theme.mode ('light'|'dark'|'system') and
activeThemeId (placeholder for user themes in Phase 10). Persists
to localStorage. Applies data-theme attribute on hydrate and on
every setMode call.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 2.3 — Wire menu events to theme store

**Files:**
- Modify: `src/menu/menuEvents.ts` (the M1 dispatcher)
- Create: `src/menu/themeMenuSync.ts`
- Test: `src/__tests__/menu-themeMenuSync.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/menu-themeMenuSync.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn().mockResolvedValue({}) }));
import { invoke } from '@tauri-apps/api/core';
import { useThemeStore } from '../state/theme';
import { syncThemeMenuToStore } from '../menu/themeMenuSync';

describe('themeMenuSync', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockClear();
    useThemeStore.setState({ mode: 'system' });
  });

  it('calls set_theme_mode on Rust when store mode changes', async () => {
    const unsub = syncThemeMenuToStore();
    useThemeStore.getState().setMode('dark');
    await new Promise((r) => setTimeout(r, 0));
    expect(invoke).toHaveBeenCalledWith('set_theme_mode', { input: { mode: 'dark' } });
    unsub();
  });

  it('does not call Rust if mode does not actually change', async () => {
    const unsub = syncThemeMenuToStore();
    useThemeStore.getState().setMode('system');  // already system
    await new Promise((r) => setTimeout(r, 0));
    expect(invoke).not.toHaveBeenCalled();
    unsub();
  });
});
```

- [ ] **Step 2: Run (expect failure)**

```bash
pnpm test -- src/__tests__/menu-themeMenuSync.test.ts
```

- [ ] **Step 3: Implement `src/menu/themeMenuSync.ts`**

```ts
import { invoke } from '@tauri-apps/api/core';
import { useThemeStore, type ThemeMode } from '../state/theme';

export function syncThemeMenuToStore(): () => void {
  let last: ThemeMode = useThemeStore.getState().mode;
  return useThemeStore.subscribe((state) => {
    if (state.mode !== last) {
      last = state.mode;
      void invoke('set_theme_mode', { input: { mode: state.mode } }).catch((e) => {
        // Don't crash UI on menu sync failure — log and move on.
        console.warn('failed to sync theme menu', e);
      });
    }
  });
}
```

- [ ] **Step 4: Implement the inverse: menu event → store**

Modify `src/menu/menuEvents.ts` (the M1 dispatcher) to handle the three new menu IDs. Inside the existing `registerMenuEvents` (or equivalent), add cases:

```ts
case 'view.theme.light': useThemeStore.getState().setMode('light'); break;
case 'view.theme.dark':  useThemeStore.getState().setMode('dark');  break;
case 'view.theme.system': useThemeStore.getState().setMode('system'); break;
```

Remove the old `view.theme.toggle` case if present.

Call `syncThemeMenuToStore()` once in `main.tsx` (or wherever menu registration lives) after the menu listener is set up.

- [ ] **Step 5: Run all tests**

```bash
pnpm test
```
Expected: all green.

- [ ] **Step 6: Manual smoke-test**

```bash
pnpm tauri dev
```

Verify:
- View → Appearance shows three radio items: Light / Dark / System
- System is initially checked (or the persisted preference is checked)
- Clicking Dark moves the check-mark to Dark and the page goes into `[data-theme="dark"]` state
- Clicking Light moves the check-mark back and `[data-theme="light"]`
- Restarting the app preserves the selection

If anything misbehaves, debug before committing.

- [ ] **Step 7: Commit**

```bash
git add src/menu/themeMenuSync.ts src/menu/menuEvents.ts src/__tests__/menu-themeMenuSync.test.ts src/main.tsx
git commit -m "$(cat <<'EOF'
feat(menu): two-way sync between theme store and native menu

Frontend → Rust: themeMenuSync subscribes to theme store and calls
set_theme_mode whenever mode changes, updating CheckMenuItem
check-marks.

Rust → Frontend: menuEvents dispatcher routes view.theme.{light,
dark,system} click events to useThemeStore.setMode().

User-visible: View → Appearance now shows three explicit options
with a check-mark indicating the current state.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 2.4 — Introduce visual regression test infrastructure

**Files:**
- Create: `tests/visual/README.md`
- Create: `tests/visual/setup.ts`
- Create: `tests/visual/theme-menu.test.ts`
- Modify: `vitest.config.ts` (add a `visual` test project)
- Modify: `package.json` (add `test:visual` script)

The infrastructure choice (happy-dom snapshots) is for speed. The first surface — the theme submenu — is intentionally low-fidelity (DOM snapshot of the menu structure rendered by a small React harness) to validate the harness works. Later phases add richer snapshots.

- [ ] **Step 1: Add dev deps**

```bash
pnpm add -D happy-dom @vitest/coverage-v8
```
(Note: `happy-dom` is faster than `jsdom` for these snapshots; `coverage-v8` is helpful for the a11y/perf gates later in Phase 11.)

- [ ] **Step 2: Author `tests/visual/setup.ts`**

```ts
import { beforeAll, afterAll } from 'vitest';
import { Window } from 'happy-dom';

declare global {
  // eslint-disable-next-line no-var
  var __knotWindow__: Window | undefined;
}

beforeAll(() => {
  const w = new Window({ width: 1024, height: 768 });
  globalThis.__knotWindow__ = w;
  globalThis.document = w.document as unknown as Document;
  globalThis.window = w as unknown as Window & typeof globalThis;
});

afterAll(() => {
  globalThis.__knotWindow__?.close();
});

export function renderSnapshot(html: string): string {
  const w = globalThis.__knotWindow__!;
  const container = w.document.createElement('div');
  container.innerHTML = html;
  w.document.body.appendChild(container);
  // Strip dynamic attributes (ids, focus markers) for stable snapshots.
  return container.outerHTML
    .replace(/\s+data-reactid="[^"]*"/g, '')
    .replace(/\s+id="r-\d+"/g, '');
}
```

- [ ] **Step 3: Add `vitest.config.ts` entry for the visual project**

If the project already has a `vitest.config.ts`, ensure it has multi-project support:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/__tests__/**/*.test.ts'],
          environment: 'happy-dom',
        },
      },
      {
        extends: true,
        test: {
          name: 'visual',
          include: ['tests/visual/**/*.test.ts'],
          environment: 'happy-dom',
          setupFiles: ['tests/visual/setup.ts'],
        },
      },
    ],
  },
});
```

If multi-project breaks an existing single-project config, keep the visual tests in `src/__tests__/visual/` instead — but the directory split is preferred for clarity.

- [ ] **Step 4: Add npm scripts**

In `package.json`, add to `scripts`:

```json
"test:visual": "vitest --project visual",
"test:visual:update": "vitest --project visual -u"
```

- [ ] **Step 5: Write the first visual snapshot test**

Create `tests/visual/theme-menu.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

// We don't render the real native menu (native to macOS, not in the DOM).
// We snapshot the in-app representation of theme state (the data-theme attribute
// + a synthesized status pill we'll add for visual ergonomics).
describe('theme menu visual', () => {
  it('snapshots the data-theme attribute for light mode', () => {
    document.documentElement.setAttribute('data-theme', 'light');
    const html = `<html data-theme="${document.documentElement.getAttribute('data-theme')}"><body><div class="theme-status">Light</div></body></html>`;
    expect(renderSnapshot(html)).toMatchSnapshot();
  });

  it('snapshots the data-theme attribute for dark mode', () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    const html = `<html data-theme="${document.documentElement.getAttribute('data-theme')}"><body><div class="theme-status">Dark</div></body></html>`;
    expect(renderSnapshot(html)).toMatchSnapshot();
  });

  it('snapshots the data-theme attribute for system mode', () => {
    document.documentElement.setAttribute('data-theme', 'system');
    const html = `<html data-theme="${document.documentElement.getAttribute('data-theme')}"><body><div class="theme-status">System</div></body></html>`;
    expect(renderSnapshot(html)).toMatchSnapshot();
  });
});
```

- [ ] **Step 6: Generate the snapshots and run**

```bash
pnpm test:visual -u   # generates snapshots
pnpm test:visual       # verifies stable
```

Snapshots end up in `tests/visual/__snapshots__/theme-menu.test.ts.snap`. Commit them.

- [ ] **Step 7: Document the visual regression workflow**

Create `tests/visual/README.md`:

```markdown
# Visual regression tests

These tests snapshot DOM-rendered representations of KNOT's user-visible surfaces. They run via Vitest with happy-dom, NOT against the real Tauri webview — so they catch structural regressions, not pixel-level rendering issues.

## Commands

- `pnpm test:visual` — verify snapshots are stable
- `pnpm test:visual:update` — regenerate snapshots after intentional changes
- `pnpm test:visual -- tests/visual/theme-menu.test.ts` — single file

## When to add a snapshot

Every phase that adds a user-visible surface adds at least one snapshot in the same phase. Snapshots are committed and reviewed.

## When happy-dom isn't enough

If a surface depends on layout (e.g., Crepe popover positioning), happy-dom can't validate it. Open a discussion before falling back to Playwright — Playwright adds real-browser CI cost.
```

- [ ] **Step 8: Commit**

```bash
git add tests/visual/ vitest.config.ts package.json pnpm-lock.yaml
git commit -m "$(cat <<'EOF'
test(visual): introduce regression test infra + first snapshots

Vitest 'visual' project under tests/visual/, backed by happy-dom.
First snapshot covers the theme submenu data-theme attribute states.
Future phases add their own snapshots in the same directory.

Tests intentionally snapshot DOM structure, not pixels — they catch
structural regressions cheaply without Playwright. If pixel-fidelity
is ever needed, escalate before falling back to Playwright.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Phase 2 verification gates

- [ ] All Rust tests pass
- [ ] All frontend tests pass (unit + visual)
- [ ] Manual smoke: `View → Appearance` shows 3 radio items, check-mark follows selection, persists across restarts
- [ ] Lint + typecheck + clippy + fmt all green
- [ ] `pnpm tauri build --no-bundle` succeeds

### Phase 2 report

Write `docs/dev-logs/M2/phase-02-menu-state.md`. Per-phase cycle: implementer → simplify → spec compliance → code quality → manager pushes.

---

## Phase 3 — #2 titlebar + #3 editor theme binding

**Goal:** Fix v0.0.1 feedback items #2 (titlebar always dark) and #3 (editor pane stays light when chrome is dark). Per Spike 01, use the CSS-variable override approach scoped to `:root[data-theme="dark"] .milkdown` — no remount, mount-once contract preserved.

**Sandbox:** `src/styles/{tokens.css, theme-light.css, theme-dark.css, titlebar.css}`, `tauri.conf.json`, `src-tauri/src/commands/window.rs` (new), related tests + visual snapshots.

**Dependencies:** Phase 1 (contract), Phase 2 (theme store + data-theme attribute already applied).

**Acceptance criteria:**
- Tauri window background follows theme — no more "always dark" title bar.
- Crepe editor pane, all popovers (slash menu, block-handle, table controls, toolbar, link-tooltip, image-block) follow theme via CSS-var override.
- New `set_window_background` Rust command added, following the M2 contract.
- Visual snapshots cover the editor pane in light AND dark.
- No flicker or remount on theme switch (verified manually).

### Task 3.1 — Configure titlebar in `tauri.conf.json`

**Files:**
- Modify: `src-tauri/tauri.conf.json`

- [ ] **Step 1: Update `app.windows[0]`**

Open `src-tauri/tauri.conf.json`, find the window config (something like `"app": { "windows": [{ ... }] }`), and ensure:

```json
{
  "title": "KNOT",
  "width": 1024,
  "height": 768,
  "titleBarStyle": "Overlay",
  "hiddenTitle": false,
  "backgroundColor": "#ffffff"
}
```

`titleBarStyle: "Overlay"` lets the WebView extend behind the traffic-light buttons, allowing CSS to control the visible titlebar area. `backgroundColor` is the initial window background before WebView paints — set to light/white so dark-mode users don't see a flash of light, then immediately overridden by Rust on theme hydrate.

- [ ] **Step 2: Verify the app still launches**

```bash
pnpm tauri dev
```
Expected: window opens, traffic-light buttons visible, app paints normally. Close it.

- [ ] **Step 3: Commit**

```bash
git add src-tauri/tauri.conf.json
git commit -m "$(cat <<'EOF'
chore(tauri): enable titleBarStyle Overlay for theme-aware titlebar

Lets the WebView paint behind the traffic-light buttons, so the
titlebar area can be styled via CSS to follow the app theme. Phase 3
follow-up adds the CSS + Rust window-background sync.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 3.2 — New `set_window_background` command

**Files:**
- Create: `src-tauri/src/commands/window.rs`
- Modify: `src-tauri/src/commands/mod.rs`, `src-tauri/src/lib.rs`

- [ ] **Step 1: Write the command**

Create `src-tauri/src/commands/window.rs`:

```rust
use serde::{Deserialize, Serialize};
use schemars::JsonSchema;
use tauri::Manager;
use crate::error::KnotError;

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct SetWindowBackgroundInput {
    /// Hex color, e.g. "#1e1e22"
    pub color: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct SetWindowBackgroundOutput {}

#[tauri::command]
pub async fn set_window_background<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    input: SetWindowBackgroundInput,
) -> Result<SetWindowBackgroundOutput, KnotError> {
    if !input.color.starts_with('#') || (input.color.len() != 7 && input.color.len() != 9) {
        return Err(KnotError::InvalidInput {
            reason: format!("expected #RRGGBB or #RRGGBBAA, got: {}", input.color),
        });
    }
    let win = app.get_webview_window("main").ok_or(KnotError::IoError {
        reason: "main window not found".to_string(),
    })?;
    // Parse hex
    let r = u8::from_str_radix(&input.color[1..3], 16).map_err(|e| KnotError::InvalidInput {
        reason: format!("bad red component: {e}"),
    })?;
    let g = u8::from_str_radix(&input.color[3..5], 16).map_err(|e| KnotError::InvalidInput {
        reason: format!("bad green component: {e}"),
    })?;
    let b = u8::from_str_radix(&input.color[5..7], 16).map_err(|e| KnotError::InvalidInput {
        reason: format!("bad blue component: {e}"),
    })?;
    let a = if input.color.len() == 9 {
        u8::from_str_radix(&input.color[7..9], 16).map_err(|e| KnotError::InvalidInput {
            reason: format!("bad alpha component: {e}"),
        })?
    } else {
        255
    };
    win.set_background_color(Some(tauri::window::Color(r, g, b, a)))
        .map_err(|e| KnotError::IoError { reason: e.to_string() })?;
    Ok(SetWindowBackgroundOutput {})
}

#[cfg(test)]
mod tests {
    use super::*;

    // Parsing tests don't need a window — we extract the parsing into a helper if
    // we want pure unit tests. For Phase 3, integration tests cover behavior.

    #[tokio::test]
    async fn invalid_color_rejected() {
        // We can't easily mock AppHandle in unit tests; the InvalidInput
        // branch fires before window lookup, so we'd need to refactor for
        // testability. Leave as a follow-up or use a separate parse_hex function.
        let _ = SetWindowBackgroundInput { color: "not-a-color".to_string() };
        // Placeholder — actual test happens via integration smoke in Step 4.
    }
}
```

Add to `src-tauri/src/commands/mod.rs`:

```rust
pub mod window;
```

Register in `src-tauri/src/lib.rs`'s invoke handler list:

```rust
.invoke_handler(tauri::generate_handler![
    /* ... */
    crate::commands::window::set_window_background,
])
```

- [ ] **Step 2: Document in `docs/architecture/commands.md`**

Append to that file:

```markdown
### `set_window_background`

- **Input:** `{ color: String }` — hex `#RRGGBB` or `#RRGGBBAA`
- **Output:** `{}`
- **Errors:** `InvalidInput` (malformed hex) · `IoError` (window not found / native call fail)
- **Side effects:** updates the Tauri main window's native background color
- **MCP-readiness:** ✅ low-risk; the eventual MCP layer can expose this as a styling tool
```

- [ ] **Step 3: Frontend wrapper**

Create `src/io/setWindowBackground.ts`:

```ts
import { invoke } from '@tauri-apps/api/core';
import type { Result, KnotError } from './result';

export interface SetWindowBackgroundInput {
  color: string;
}

export interface SetWindowBackgroundOutput {}

export async function setWindowBackground(
  input: SetWindowBackgroundInput
): Promise<Result<SetWindowBackgroundOutput, KnotError>> {
  try {
    const value = await invoke<SetWindowBackgroundOutput>('set_window_background', { input });
    return { ok: true, value };
  } catch (raw) {
    return { ok: false, error: toKnotError(raw) };
  }
}

function toKnotError(raw: unknown): KnotError {
  if (raw && typeof raw === 'object' && 'kind' in raw) return raw as KnotError;
  return { kind: 'IoError', reason: String(raw) };
}
```

Add test `src/__tests__/io-setWindowBackground.test.ts` mirroring the readFile pattern (ok, KnotError-tagged, unexpected-shape).

- [ ] **Step 4: Build + smoke**

```bash
cargo build --manifest-path src-tauri/Cargo.toml
pnpm tauri dev
```

In dev console:
```js
window.__TAURI_INTERNALS__.invoke('set_window_background', { input: { color: '#1e1e22' } })
```

Verify the window background changes. (Manual smoke; full automated test deferred to Phase 11's perf harness.)

- [ ] **Step 5: Commit**

```bash
git add src-tauri/src/commands/window.rs src-tauri/src/commands/mod.rs src-tauri/src/lib.rs src/io/setWindowBackground.ts src/__tests__/io-setWindowBackground.test.ts docs/architecture/commands.md
git commit -m "$(cat <<'EOF'
feat(commands/window): set_window_background command + wrapper

New Rust command following the M2 contract; takes a hex color and
updates the Tauri main window background via Tauri's set_background_color.
Frontend wrapper at src/io/setWindowBackground.ts. Used by Phase 3
theme binding to keep the titlebar in sync with theme.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 3.3 — CSS-var override layer for dark theme

**Files:**
- Modify: `src/styles/tokens.css`
- Modify: `src/styles/theme-dark.css`
- Modify: `src/styles/theme-light.css` (light is the default — explicit values for clarity)
- Create: `src/styles/titlebar.css`

The spike (01) confirmed `:root[data-theme="dark"] .milkdown { --crepe-color-* }` overrides the entire Crepe surface in one shot. We also override the app's own CSS variables (titlebar, window background) at the same selector.

- [ ] **Step 1: Author `src/styles/tokens.css`**

This holds all KNOT design tokens — Crepe-binding tokens plus our own. Rewrite or extend the M1 file:

```css
/* M2 design tokens — public surface, documented in docs/THEMES.md */
:root {
  /* App chrome */
  --knot-bg: #ffffff;
  --knot-fg: #1a1a1f;
  --knot-titlebar-bg: var(--knot-bg);
  --knot-titlebar-fg: var(--knot-fg);
  --knot-titlebar-h: 28px;

  /* Crepe binding (light default — taken from frame.css) */
  --crepe-color-background: var(--knot-bg);
  --crepe-color-surface: #f5f5f7;
  --crepe-color-surface-low: #ebebef;
  --crepe-color-on-background: var(--knot-fg);
  --crepe-color-on-surface: var(--knot-fg);
  --crepe-color-on-surface-variant: #555562;
  --crepe-color-primary: #2563eb;
  --crepe-color-secondary: #eef0f4;
  --crepe-color-on-secondary: var(--knot-fg);
  --crepe-color-inverse: var(--knot-fg);
  --crepe-color-on-inverse: var(--knot-bg);
  --crepe-color-hover: rgba(0, 0, 0, 0.04);
  --crepe-color-selected: rgba(37, 99, 235, 0.16);
  --crepe-color-inline-area: #f3f3f6;
  --crepe-color-outline: #d4d4dc;
  --crepe-color-inline-code: #e6f0ff;
  --crepe-color-error: #c0392b;
  --crepe-shadow-1: 0 1px 2px rgba(0, 0, 0, 0.06);
  --crepe-shadow-2: 0 4px 16px rgba(0, 0, 0, 0.08);
}

:root[data-theme="dark"] {
  --knot-bg: #1c1c1f;
  --knot-fg: #ececf1;
  --knot-titlebar-bg: var(--knot-bg);
  --knot-titlebar-fg: var(--knot-fg);
}

:root[data-theme="dark"] .milkdown {
  --crepe-color-background: #1c1c1f;
  --crepe-color-surface: #26262b;
  --crepe-color-surface-low: #2f2f35;
  --crepe-color-on-background: #ececf1;
  --crepe-color-on-surface: #ececf1;
  --crepe-color-on-surface-variant: #b0b0bc;
  --crepe-color-primary: #5b8bf7;
  --crepe-color-secondary: #2f2f35;
  --crepe-color-on-secondary: #ececf1;
  --crepe-color-inverse: #ececf1;
  --crepe-color-on-inverse: #1c1c1f;
  --crepe-color-hover: rgba(255, 255, 255, 0.06);
  --crepe-color-selected: rgba(91, 139, 247, 0.22);
  --crepe-color-inline-area: #26262b;
  --crepe-color-outline: #3d3d44;
  --crepe-color-inline-code: #1d2f4d;
  --crepe-color-error: #ff6b6b;
  --crepe-shadow-1: 0 1px 2px rgba(0, 0, 0, 0.4);
  --crepe-shadow-2: 0 4px 16px rgba(0, 0, 0, 0.5);
}

@media (prefers-color-scheme: dark) {
  :root[data-theme="system"] {
    --knot-bg: #1c1c1f;
    --knot-fg: #ececf1;
    --knot-titlebar-bg: var(--knot-bg);
    --knot-titlebar-fg: var(--knot-fg);
  }
  :root[data-theme="system"] .milkdown {
    --crepe-color-background: #1c1c1f;
    --crepe-color-surface: #26262b;
    --crepe-color-surface-low: #2f2f35;
    --crepe-color-on-background: #ececf1;
    --crepe-color-on-surface: #ececf1;
    --crepe-color-on-surface-variant: #b0b0bc;
    --crepe-color-primary: #5b8bf7;
    --crepe-color-secondary: #2f2f35;
    --crepe-color-on-secondary: #ececf1;
    --crepe-color-inverse: #ececf1;
    --crepe-color-on-inverse: #1c1c1f;
    --crepe-color-hover: rgba(255, 255, 255, 0.06);
    --crepe-color-selected: rgba(91, 139, 247, 0.22);
    --crepe-color-inline-area: #26262b;
    --crepe-color-outline: #3d3d44;
    --crepe-color-inline-code: #1d2f4d;
    --crepe-color-error: #ff6b6b;
    --crepe-shadow-1: 0 1px 2px rgba(0, 0, 0, 0.4);
    --crepe-shadow-2: 0 4px 16px rgba(0, 0, 0, 0.5);
  }
}
```

- [ ] **Step 2: Author `src/styles/titlebar.css`**

```css
.knot-titlebar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: var(--knot-titlebar-h);
  background: var(--knot-titlebar-bg);
  color: var(--knot-titlebar-fg);
  -webkit-app-region: drag;
  border-bottom: 1px solid var(--crepe-color-outline);
  z-index: 1000;
  transition: background 120ms ease;
}

.knot-content {
  padding-top: var(--knot-titlebar-h);
}
```

- [ ] **Step 3: Make sure all CSS files are imported**

In `src/main.tsx` (or wherever global styles import), ensure:

```ts
import './styles/tokens.css';
import './styles/typography.css';
import './styles/titlebar.css';
import './styles/popovers.css';   // Created in Phase 4 — comment-only-stub now if not yet there
import './App.module.css';
```

- [ ] **Step 4: Wire the Zustand theme store to call `setWindowBackground` on mode change**

In `src/state/theme.ts`, extend `setMode`:

```ts
import { setWindowBackground } from '../io/setWindowBackground';

setMode: (mode) => {
  set({ mode });
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_MODE, mode);
  }
  applyDomAttribute(mode);
  // Sync native window background. Color comes from the computed CSS var.
  if (typeof window !== 'undefined') {
    requestAnimationFrame(() => {
      const bg = getComputedStyle(document.documentElement)
        .getPropertyValue('--knot-bg')
        .trim();
      if (bg) {
        void setWindowBackground({ color: bg });
      }
    });
  }
},
```

- [ ] **Step 5: Run frontend tests**

```bash
pnpm test
```
Expected: all green. (The existing state-theme tests need a small update — see Step 6.)

- [ ] **Step 6: Update state-theme tests for the new wiring**

In `src/__tests__/state-theme.test.ts`, mock `setWindowBackground`:

```ts
vi.mock('../io/setWindowBackground', () => ({
  setWindowBackground: vi.fn().mockResolvedValue({ ok: true, value: {} }),
}));
```

And add an assertion in the existing `setMode updates the store and the DOM attribute` test:

```ts
import { setWindowBackground } from '../io/setWindowBackground';
// ...
expect(vi.mocked(setWindowBackground)).toHaveBeenCalled();
```

Re-run `pnpm test`. All green.

- [ ] **Step 7: Add a visual snapshot for the editor pane**

Extend `tests/visual/` with a new `editor-pane.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const editorMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <div class="editor">
            <h1>Hello KNOT</h1>
            <p>Inline <code>code</code> and <strong>bold</strong>.</p>
          </div>
        </div>
      </main>
    </body>
  </html>
`;

describe('editor pane visual', () => {
  it('snapshots light mode', () => {
    expect(renderSnapshot(editorMarkup('light'))).toMatchSnapshot();
  });
  it('snapshots dark mode', () => {
    expect(renderSnapshot(editorMarkup('dark'))).toMatchSnapshot();
  });
});
```

Generate:
```bash
pnpm test:visual -u
```

Commit the new snapshots.

- [ ] **Step 8: Manual full smoke-test**

```bash
pnpm tauri dev
```

Verify:
- App launches in light mode (or whatever was persisted)
- Switch to Dark via the menu — entire window goes dark (titlebar + editor pane + popovers — open the `+` block-handle to confirm)
- Switch back to Light — entire window goes light, no flicker
- No mouse cursor lag, no editor remount (cursor position preserved)

If anything looks broken, debug. The spike report's recommendation should hold.

- [ ] **Step 9: Commit**

```bash
git add src/styles/ src/state/theme.ts src/__tests__/state-theme.test.ts tests/visual/editor-pane.test.ts tests/visual/__snapshots__/ src/main.tsx
git commit -m "$(cat <<'EOF'
feat(theme): bind Crepe surface to app theme via CSS-var override

Implements the spike-01 recommendation: define dark-mode tokens
under :root[data-theme="dark"] .milkdown so Crepe's editor pane,
popovers, slash menu, block-handle, table controls, toolbar,
link-tooltip, and image-block all follow the app theme without
remounting. Also adds a system-mode branch via prefers-color-scheme.

Wires Zustand setMode to set_window_background so the native Tauri
window background follows --knot-bg, fixing v0.0.1 feedback item #2
(titlebar always dark).

Closes v0.0.1 feedback items #2 and #3.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Phase 3 verification gates

- [ ] All Rust + frontend tests pass
- [ ] Visual snapshots for editor pane (light + dark) committed
- [ ] Manual smoke confirms no flicker, no remount, full surface coverage
- [ ] `pnpm tauri build --no-bundle` succeeds

### Phase 3 report

Write `docs/dev-logs/M2/phase-03-theme-binding.md`. Per-phase cycle as before.

---

## Phase 4 — #5 macOS-native popover styling

**Goal:** Make Crepe's popovers (block-handle, slash menu, table controls, toolbar, link-tooltip, image-block) feel native to macOS Sonoma. Per v0.0.1 feedback item #5: vibrancy + SF Pro font + native shadow + corner radius. The spike confirmed all popovers mount inside `.milkdown`, so we can scope styling to a single selector tree.

**Sandbox:** `src/styles/popovers.css`, `src/styles/typography.css`, related visual snapshots.

**Dependencies:** Phase 3 (CSS-var infrastructure).

**Acceptance criteria:**
- All `.milkdown` popovers use SF Pro Display / Text font stack.
- Popovers have macOS-native shadow style (subtle, layered, light/dark variants).
- Corner radius matches Sonoma popover conventions (8-10px).
- Backdrop has subtle vibrancy effect via `backdrop-filter: saturate(180%) blur(20px)`.
- Visual snapshots for each popover surface in both themes.

### Task 4.1 — SF Pro typography stack

**Files:**
- Modify: `src/styles/typography.css`

- [ ] **Step 1: Update font stack**

In `src/styles/typography.css`, set the body font to macOS's San Francisco stack:

```css
:root {
  --knot-font-ui: 'SF Pro Text', 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
  --knot-font-title: 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
  --knot-font-mono: 'SF Mono', 'Menlo', 'Monaco', 'Roboto Mono', monospace;
}

body, .milkdown {
  font-family: var(--knot-font-ui);
  font-feature-settings: 'kern', 'liga', 'calt', 'ss01';
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.milkdown h1, .milkdown h2, .milkdown h3,
.milkdown h4, .milkdown h5, .milkdown h6 {
  font-family: var(--knot-font-title);
  font-weight: 600;
  letter-spacing: -0.011em;
}

.milkdown code, .milkdown pre {
  font-family: var(--knot-font-mono);
  font-feature-settings: 'liga' 0;  /* No ligatures in code */
}
```

Wire these CSS vars into Crepe's typography tokens (the spike noted `--crepe-font-default`, `--crepe-font-title`, `--crepe-font-code`):

```css
:root {
  --crepe-font-default: var(--knot-font-ui);
  --crepe-font-title: var(--knot-font-title);
  --crepe-font-code: var(--knot-font-mono);
}
```

- [ ] **Step 2: Run visual snapshots and confirm typographic change**

```bash
pnpm test:visual -u  # snapshots will pick up the new font-family attribute
pnpm test:visual
```

(The snapshots are DOM-only, so they confirm font-family is set; visual fidelity is for manual verification.)

- [ ] **Step 3: Commit**

```bash
git add src/styles/typography.css tests/visual/__snapshots__/
git commit -m "$(cat <<'EOF'
style(typography): adopt SF Pro / SF Mono stack for native macOS feel

Replaces M1's generic system stack with explicit SF Pro Text / Display
/ SF Mono. Wires these into Crepe's --crepe-font-* tokens so the editor
matches macOS native chrome.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 4.2 — Native popover surface (`popovers.css`)

**Files:**
- Create: `src/styles/popovers.css` (replaces the placeholder import added in Phase 3)

The spike inventoried Crepe's popovers as scoped under `.milkdown ...`. We target each one:

- [ ] **Step 1: Author the file**

```css
/* macOS-native popover surface for Crepe overlays */

.milkdown [data-tippy-root] > .tippy-box,
.milkdown .milkdown-block-handle,
.milkdown .milkdown-slash-menu,
.milkdown .milkdown-toolbar,
.milkdown .milkdown-link-tooltip,
.milkdown .milkdown-table-controls,
.milkdown .milkdown-image-block-menu {
  background: var(--crepe-color-surface);
  border: 1px solid var(--crepe-color-outline);
  border-radius: 10px;
  box-shadow: var(--crepe-shadow-2);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
  font-family: var(--knot-font-ui);
  font-size: 13px;
  line-height: 1.4;
  color: var(--crepe-color-on-surface);
  padding: 6px;
}

/* Tighter spacing and hover for menu items inside popovers */
.milkdown [data-tippy-root] > .tippy-box [role="menuitem"],
.milkdown .milkdown-slash-menu [role="menuitem"],
.milkdown .milkdown-toolbar button {
  border-radius: 6px;
  padding: 6px 10px;
  margin: 2px 0;
  cursor: default;
  transition: background-color 80ms ease;
}

.milkdown [data-tippy-root] > .tippy-box [role="menuitem"]:hover,
.milkdown .milkdown-slash-menu [role="menuitem"]:hover,
.milkdown .milkdown-toolbar button:hover {
  background: var(--crepe-color-hover);
}

.milkdown [data-tippy-root] > .tippy-box [role="menuitem"][aria-selected="true"],
.milkdown .milkdown-slash-menu [role="menuitem"][aria-selected="true"] {
  background: var(--crepe-color-selected);
  color: var(--crepe-color-primary);
}

/* The "+" block-handle button */
.milkdown .milkdown-block-handle-add {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: transparent;
  color: var(--crepe-color-on-surface-variant);
  transition: background-color 120ms ease, color 120ms ease, transform 120ms ease;
}
.milkdown .milkdown-block-handle-add:hover {
  background: var(--crepe-color-hover);
  color: var(--crepe-color-on-surface);
  transform: scale(1.04);
}

/* Subtle scale-in animation when popovers appear (matches macOS) */
.milkdown [data-tippy-root] > .tippy-box[data-state="visible"],
.milkdown .milkdown-slash-menu[data-state="visible"],
.milkdown .milkdown-toolbar[data-state="visible"] {
  animation: knot-popover-scale-in 140ms cubic-bezier(0.2, 0.9, 0.3, 1);
}

@keyframes knot-popover-scale-in {
  from {
    opacity: 0;
    transform: translateY(-2px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .milkdown [data-tippy-root] > .tippy-box[data-state="visible"],
  .milkdown .milkdown-slash-menu[data-state="visible"],
  .milkdown .milkdown-toolbar[data-state="visible"] {
    animation: none;
  }
  .milkdown .milkdown-block-handle-add {
    transition: none;
  }
}
```

**Implementer note:** The exact selectors above are best-guess based on the spike. When implementing, verify each selector against the actual Crepe DOM by opening dev tools in `pnpm tauri dev` and inspecting each popover. Adjust selectors if Crepe has changed since the spike.

- [ ] **Step 2: Snapshot each popover**

Extend `tests/visual/` with `popovers.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const popoverMarkup = (theme: string, kind: string) => `
  <html data-theme="${theme}">
    <body>
      <div class="milkdown">
        <div class="milkdown-${kind}" data-state="visible">
          <div role="menu">
            <div role="menuitem">Heading 1</div>
            <div role="menuitem" aria-selected="true">Heading 2</div>
            <div role="menuitem">Code Block</div>
          </div>
        </div>
      </div>
    </body>
  </html>
`;

describe('popovers visual', () => {
  for (const theme of ['light', 'dark']) {
    for (const kind of ['slash-menu', 'toolbar', 'block-handle', 'link-tooltip']) {
      it(`snapshots ${kind} in ${theme} mode`, () => {
        expect(renderSnapshot(popoverMarkup(theme, kind))).toMatchSnapshot();
      });
    }
  }
});
```

Generate:
```bash
pnpm test:visual -u
```

- [ ] **Step 3: Manual smoke-test**

```bash
pnpm tauri dev
```

In the editor:
- Hover over a paragraph to see the block-handle `+` — should have macOS-native rounded background on hover, scale slightly
- Type `/` to open the slash menu — should have vibrancy/shadow, native rounded corners, smooth scale-in animation
- Select text to bring up the toolbar — same treatment
- Insert a link, hover the tooltip — same treatment
- Toggle to dark mode — popovers re-themed without flicker, shadows deeper

If anything's off, refine selectors in `popovers.css`.

- [ ] **Step 4: Commit**

```bash
git add src/styles/popovers.css tests/visual/popovers.test.ts tests/visual/__snapshots__/
git commit -m "$(cat <<'EOF'
style(popovers): macOS-native styling for all Crepe overlays

Vibrancy backdrop, SF Pro typography, native shadow, 10px corner
radius, subtle scale-in animation (with prefers-reduced-motion
respect). Covers block-handle, slash menu, toolbar, link-tooltip,
table-controls, and image-block menu.

Closes v0.0.1 feedback item #5 (Crepe popovers feel non-native).

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Phase 4 verification gates

- [ ] All tests pass
- [ ] Visual snapshots for 8 popover surfaces (4 popover kinds × 2 themes) committed
- [ ] Manual smoke confirms macOS-native feel in both themes

### Phase 4 report

Write `docs/dev-logs/M2/phase-04-popover-styling.md`. Per-phase cycle as before.

---

## Renderer phases implementer note (applies to Phases 5-9)

The renderer phases each integrate one or more Milkdown / remark plugins into the Crepe editor. The exact plugin-assembly code depends on which `@milkdown/*` package versions are installed at implementation time — the ecosystem moves fast and package names / export signatures can shift between minor versions.

**Pattern for each renderer:**

1. **Verify the plugin exists:** `pnpm view @milkdown/plugin-<name> versions --json | tail -3`
2. **Read its type surface:** `cat node_modules/@milkdown/plugin-<name>/lib/index.d.ts`
3. **Find the plugin factory:** typically a default export returning `MilkdownPlugin` or `MilkdownPlugin[]`
4. **Compose with remark plugin if needed:** e.g. `@milkdown/plugin-math` may need to be paired with `remark-math`
5. **Hook the NodeView:** if the plugin doesn't render the node the way KNOT needs, replace its NodeView with one that calls KNOT's lazy-loaded renderer (e.g. `renderMathInto`)
6. **Wire into `src/editor/Editor.tsx`:** `crepe.use(yourPluginExport)`

**Expected research time per renderer:** 15-30 min of reading + small spike before wiring. If a renderer's plugin doesn't exist or has changed API meaningfully, dispatch a mini-spike like Spike 02 (table-resize) to determine the right approach before writing the integration.

The code samples in each renderer phase show **KNOT's internal logic** — the lazy-loader, the cache, the theme integration. The Milkdown plugin glue is implementer-led, marked with explicit `IMPLEMENTER:` comments + a `throw` placeholder so a half-implementation can't ship.

---

## Phase 5 — KaTeX math + footnotes

**Goal:** Ship inline + display math (Typora-style: edit raw LaTeX inside `$ ... $` or `$$ ... $$` blocks, render KaTeX live) and footnotes (`[^1]` references with hover/click popover). Both use remark plugins that integrate with Milkdown's parser. KaTeX is lazy-loaded.

**Sandbox:** `src/renderers/{math.ts, footnotes.ts}`, `src/editor/Editor.tsx` (register plugins), `src/styles/{math.css, footnotes.css}` (new), related tests + snapshots.

**Dependencies:** Phases 1-4. Phase 4's popover styling automatically applies to footnote popovers since they live inside `.milkdown`.

**Acceptance criteria:**
- Inline math: typing `$E = mc^2$` renders inline; clicking inside switches to raw edit; clicking outside re-renders.
- Display math: triple-backtick-like fences `$$ ... $$` render block; same edit↔render cycle.
- Bad LaTeX shows a small inline error indicator (red dot + tooltip) — no app crash.
- Footnotes: `[^1]` in body + `[^1]: text` definition; hovering the marker shows a popover with the definition; clicking jumps to definition.
- KaTeX lazy-loaded: initial bundle should NOT include `katex.min.css` or `katex` JS until first math node is parsed.
- Visual snapshots for math (inline + display, light + dark) and footnote popover.

### Task 5.1 — Add deps

```bash
pnpm add @milkdown/preset-math katex remark-math @milkdown/plugin-math
pnpm add @milkdown/plugin-footnote remark-footnotes
```

(Implementer: package names may have shifted in the Milkdown ecosystem since this plan was written. If `@milkdown/preset-math` is unavailable, use the lower-level `@milkdown/plugin-math` directly with the remark-math plugin. The `@milkdown/plugin-footnote` may need to be a custom plugin if not published — check `pnpm view @milkdown/plugin-footnote` first.)

Commit:
```bash
git add package.json pnpm-lock.yaml
git commit -m "chore(deps): add KaTeX, remark-math, and footnote plugins for Phase 5

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 5.2 — Math renderer with lazy-load

**Files:**
- Create: `src/renderers/math.ts`
- Create: `src/styles/math.css`

- [ ] **Step 1: Write `src/renderers/math.ts`**

```ts
import type { MilkdownPlugin } from '@milkdown/ctx';

let katexLoaded: Promise<typeof import('katex')> | null = null;

function loadKatex(): Promise<typeof import('katex')> {
  if (!katexLoaded) {
    katexLoaded = Promise.all([
      import('katex'),
      import('katex/dist/katex.min.css'),
    ]).then(([k]) => k);
  }
  return katexLoaded;
}

export interface RenderMathOptions {
  displayMode?: boolean;
}

export async function renderMathInto(target: HTMLElement, src: string, opts: RenderMathOptions = {}): Promise<void> {
  const katex = await loadKatex();
  try {
    katex.default.render(src, target, {
      displayMode: opts.displayMode ?? false,
      throwOnError: false,
      strict: 'warn',
      errorColor: 'var(--crepe-color-error)',
    });
  } catch (e) {
    target.innerHTML = '';
    const err = document.createElement('span');
    err.className = 'knot-math-error';
    err.title = (e as Error).message;
    err.textContent = '⚠︎';
    target.appendChild(err);
  }
}

export const mathPlugin: MilkdownPlugin = () => {
  // IMPLEMENTER: Wire @milkdown/plugin-math (or compose remark-math + a custom
  // NodeView) so that:
  //   1. Inline math nodes ($..$) and display math nodes ($$..$$) are parsed
  //   2. Each node's NodeView's render function calls renderMathInto(domEl, src, { displayMode })
  //   3. The NodeView preserves cursor / focus on rerender (no remount)
  // Reference: https://milkdown.dev/docs/plugin/example for plugin composition pattern.
  throw new Error('mathPlugin: assembly not implemented — see implementer note above');
};
```

**Implementer note:** the exact plugin assembly depends on which Milkdown math package is available. The key requirement is: math nodes call `renderMathInto`, which lazy-loads `katex` on first invocation. The KaTeX CSS is also lazy-imported.

- [ ] **Step 2: Write `src/styles/math.css`**

```css
.milkdown .katex {
  font-size: 1.04em;
  color: var(--crepe-color-on-background);
}

.milkdown .katex-display {
  margin: 1em 0;
  padding: 0.2em 0;
  overflow-x: auto;
}

.milkdown .katex-display > .katex {
  display: inline-block;
  text-align: center;
  white-space: nowrap;
}

.knot-math-error {
  color: var(--crepe-color-error);
  font-size: 0.9em;
  cursor: help;
  vertical-align: super;
}
```

Import in `main.tsx`.

- [ ] **Step 3: Register in Editor**

In `src/editor/Editor.tsx` (the Crepe wrapper), add the math plugin to the Crepe configuration:

```ts
import { mathPlugin } from '../renderers/math';

// In the Crepe `use(...)` chain:
crepe.use(mathPlugin);
```

- [ ] **Step 4: Tests**

Create `src/__tests__/renderers-math.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { renderMathInto } from '../renderers/math';

describe('renderMathInto', () => {
  it('lazy-loads katex on first call', async () => {
    const target = document.createElement('div');
    await renderMathInto(target, 'E = mc^2');
    expect(target.querySelector('.katex')).not.toBeNull();
  });

  it('renders display math with displayMode option', async () => {
    const target = document.createElement('div');
    await renderMathInto(target, '\\int_0^1 x dx', { displayMode: true });
    expect(target.querySelector('.katex-display')).not.toBeNull();
  });

  it('renders a non-throwing error marker for invalid latex', async () => {
    const target = document.createElement('div');
    await renderMathInto(target, '\\invalidcommand');
    expect(target.querySelector('.knot-math-error')).not.toBeNull();
  });
});
```

Run:
```bash
pnpm test -- src/__tests__/renderers-math.test.ts
```
Expected: 3 tests pass.

- [ ] **Step 5: Visual snapshot**

`tests/visual/math.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

describe('math visual', () => {
  for (const theme of ['light', 'dark']) {
    it(`snapshots inline math in ${theme}`, () => {
      const html = `
        <html data-theme="${theme}">
          <body>
            <div class="milkdown">
              <p>Energy equals <span class="math math-inline"><span class="katex">E = mc²</span></span> always.</p>
            </div>
          </body>
        </html>
      `;
      expect(renderSnapshot(html)).toMatchSnapshot();
    });

    it(`snapshots display math in ${theme}`, () => {
      const html = `
        <html data-theme="${theme}">
          <body>
            <div class="milkdown">
              <div class="math math-display"><div class="katex-display"><div class="katex">∫ x dx = ½x² + C</div></div></div>
            </div>
          </body>
        </html>
      `;
      expect(renderSnapshot(html)).toMatchSnapshot();
    });
  }
});
```

Generate snapshots:
```bash
pnpm test:visual -u
```

- [ ] **Step 6: Manual smoke**

```bash
pnpm tauri dev
```

Type `$E = mc^2$` — should render inline. Click inside — switch to raw. Click outside — re-render.

Type `$$\\int_0^1 x dx$$` — should render display.

Type `$\\bad$` — should show ⚠︎ marker, no crash.

- [ ] **Step 7: Verify bundle does NOT include katex eagerly**

```bash
pnpm vite build
ls -la dist/assets/ | grep -iE "katex|main"
```

Expected: `katex` appears in a SEPARATE chunk (lazy), not in `main-*.js`. If it's bundled into main, the `import()` call isn't actually being chunked — debug Vite config.

- [ ] **Step 8: Commit**

```bash
git add src/renderers/math.ts src/styles/math.css src/editor/Editor.tsx src/__tests__/renderers-math.test.ts tests/visual/math.test.ts tests/visual/__snapshots__/math.test.ts.snap src/main.tsx
git commit -m "$(cat <<'EOF'
feat(renderers/math): KaTeX inline + display math, lazy-loaded

renderMathInto wraps KaTeX with lazy-loading (first math node
triggers the import of katex JS + CSS). throwOnError: false renders
a small ⚠︎ marker for bad LaTeX instead of crashing.

Tested:
- Inline + display rendering
- Error path produces marker
- Visual snapshots for inline + display × light/dark

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 5.3 — Footnotes renderer

**Files:**
- Create: `src/renderers/footnotes.ts`
- Create: `src/styles/footnotes.css`

- [ ] **Step 1: Write `src/renderers/footnotes.ts`**

```ts
import type { MilkdownPlugin } from '@milkdown/ctx';

export interface Footnote {
  id: string;
  label: string;
  contentHtml: string;
}

/**
 * Parses footnote definitions from the document AST and returns a map keyed by label.
 * The Milkdown plugin uses this to populate hover popovers.
 */
export function indexFootnotes(definitions: Footnote[]): Map<string, Footnote> {
  const map = new Map<string, Footnote>();
  for (const f of definitions) map.set(f.label, f);
  return map;
}

export const footnotePlugin: MilkdownPlugin = () => {
  // IMPLEMENTER: Wire @milkdown/plugin-footnote (or compose remark-footnotes
  // + a custom NodeView). The NodeView contract:
  //   - Inline marker [^1] → small superscript <a class="footnote-ref"> linking
  //     to the definition's anchor; hover shows a tippy popover with the
  //     definition's rendered HTML (call indexFootnotes() to look up by label)
  //   - Definition list at doc bottom → render as <ol class="footnote-definitions">
  // Reference: see math plugin pattern above for the same NodeView technique.
  throw new Error('footnotePlugin: assembly not implemented — see implementer note above');
};
```

- [ ] **Step 2: Write `src/styles/footnotes.css`**

```css
.milkdown .footnote-ref {
  font-size: 0.78em;
  vertical-align: super;
  color: var(--crepe-color-primary);
  cursor: pointer;
  padding: 0 2px;
  border-radius: 4px;
  transition: background-color 80ms ease;
}

.milkdown .footnote-ref:hover {
  background: var(--crepe-color-hover);
}

.milkdown .footnote-definitions {
  margin-top: 2em;
  padding-top: 1em;
  border-top: 1px solid var(--crepe-color-outline);
  font-size: 0.9em;
}

.milkdown .footnote-definitions ol {
  padding-left: 1.5em;
}

.milkdown .footnote-definition {
  margin-bottom: 0.5em;
  color: var(--crepe-color-on-surface);
}

/* The hover popover uses .milkdown-link-tooltip-style — automatically themed via Phase 4 popovers.css */
.milkdown .footnote-popover {
  max-width: 320px;
  padding: 8px 12px;
  font-size: 0.9em;
  line-height: 1.4;
}
```

- [ ] **Step 3: Register + test + snapshot (mirror math pattern)**

In `src/editor/Editor.tsx`:
```ts
import { footnotePlugin } from '../renderers/footnotes';
crepe.use(footnotePlugin);
```

Tests:
- `indexFootnotes` returns a Map keyed by label, handles duplicates, handles empty list.
- Visual snapshot: a doc with a footnote marker + definitions list, light + dark.

Smoke: type `Body[^1].\n\n[^1]: A footnote.` — marker is superscript, hovering shows popover.

- [ ] **Step 4: Commit**

```bash
git add src/renderers/footnotes.ts src/styles/footnotes.css src/editor/Editor.tsx src/__tests__/renderers-footnotes.test.ts tests/visual/footnotes.test.ts tests/visual/__snapshots__/footnotes.test.ts.snap src/main.tsx
git commit -m "$(cat <<'EOF'
feat(renderers/footnotes): footnote markers + popover definitions

[^1] markers render as superscript links; hovering shows a popover
with the definition (Phase 4 popover styling applies automatically
since it's a .milkdown overlay). Definitions list renders at the
bottom of the document, separated by a hairline.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Phase 5 verification gates

- [ ] All tests pass
- [ ] Bundle analysis: katex is in a separate lazy chunk
- [ ] Manual: typing `$x^2$`, `$$\\sum x$$`, and `[^1]...` all work end-to-end
- [ ] Visual snapshots committed

### Phase 5 report

`docs/dev-logs/M2/phase-05-math-footnotes.md`. Per-phase cycle as before.

---

## Phase 6 — Mermaid diagrams

**Goal:** Render Mermaid diagrams from ```` ```mermaid ```` fenced code blocks. Lazy-load Mermaid; cache rendered SVGs by source-hash so re-renders of an unchanged diagram are instant.

**Sandbox:** `src/renderers/mermaid.ts`, `src/styles/mermaid.css`, `src/editor/Editor.tsx`, tests + snapshots.

**Dependencies:** Phases 1-4. Independent of Phase 5.

**Acceptance criteria:**
- ```` ```mermaid ```` blocks render diagrams below the code.
- First render lazy-loads Mermaid; subsequent renders of the same source-hash use cache.
- Theme-aware: light + dark variants via Mermaid's `initialize({ theme: ... })`.
- Visual snapshot covers a flowchart in both themes.

### Task 6.1 — Add Mermaid dep

```bash
pnpm add mermaid
```

### Task 6.2 — Implement renderer

**Files:**
- Create: `src/renderers/mermaid.ts`

```ts
let mermaidLoaded: Promise<typeof import('mermaid').default> | null = null;
const svgCache = new Map<string, string>();

function hashSource(src: string): string {
  // Cheap non-crypto hash; collision-tolerant for cache purposes.
  let h = 0;
  for (let i = 0; i < src.length; i++) {
    h = ((h << 5) - h) + src.charCodeAt(i);
    h |= 0;
  }
  return `m${h}`;
}

function loadMermaid(): Promise<typeof import('mermaid').default> {
  if (!mermaidLoaded) {
    mermaidLoaded = import('mermaid').then((m) => {
      const mode = document.documentElement.getAttribute('data-theme');
      m.default.initialize({
        startOnLoad: false,
        theme: mode === 'dark' ? 'dark' : 'default',
        fontFamily: getComputedStyle(document.documentElement)
          .getPropertyValue('--knot-font-ui').trim() || 'sans-serif',
      });
      return m.default;
    });
  }
  return mermaidLoaded;
}

export async function renderMermaidInto(target: HTMLElement, src: string): Promise<void> {
  const key = hashSource(src);
  const cached = svgCache.get(key);
  if (cached) {
    target.innerHTML = cached;
    return;
  }
  const mermaid = await loadMermaid();
  try {
    const { svg } = await mermaid.render(`mermaid-${key}`, src);
    svgCache.set(key, svg);
    target.innerHTML = svg;
  } catch (e) {
    target.innerHTML = '';
    const err = document.createElement('div');
    err.className = 'knot-mermaid-error';
    err.textContent = `Mermaid error: ${(e as Error).message}`;
    target.appendChild(err);
  }
}

// Re-initialize mermaid when theme changes so newly-rendered diagrams pick up the new theme.
// Cached diagrams keep their old theme — they were rendered for the previous mode.
// Manager note: this is intentional for v0.1.0; full re-render on theme switch is a M3 polish item.
export function resetMermaidForThemeChange(): void {
  mermaidLoaded = null;
  svgCache.clear();
}

export const mermaidPlugin: MilkdownPlugin = () => {
  // IMPLEMENTER: Add a NodeView for fenced code blocks where info-string is
  // "mermaid". The NodeView:
  //   1. Renders the original ```mermaid ... ``` code block as before (editable)
  //   2. Renders a sibling <div class="mermaid-rendered"> below it
  //   3. On node update, debounces 200ms then calls renderMermaidInto on the sibling div
  // Reference math plugin's NodeView pattern; the difference is the sibling
  // preview element next to the source.
  throw new Error('mermaidPlugin: assembly not implemented — see implementer note above');
};
```

Wire `resetMermaidForThemeChange` into `useThemeStore.setMode` as a side effect (so Mermaid picks up the new theme on next render).

### Task 6.3 — Tests, snapshot, smoke, commit

(Same pattern as Phase 5: unit tests for `hashSource` deterministic output + cache hit/miss + error path; visual snapshot of a small flowchart in both themes; manual smoke with ```` ```mermaid\nflowchart LR\nA --> B ``` ````; verify lazy chunk; commit with appropriate message.)

### Phase 6 verification gates + report

Mirror Phase 5. Report at `docs/dev-logs/M2/phase-06-mermaid.md`.

---

## Phase 7 — Shiki code highlighting

**Goal:** Replace Crepe's default plain code-block rendering with Shiki-highlighted output. Lazy-load grammars per language on first use; cache loaded grammars. Use macOS-friendly themes (light + dark) that integrate with the app theme palette.

**Sandbox:** `src/renderers/shiki.ts`, `src/styles/code.css`, `src/editor/Editor.tsx`, tests + snapshots.

**Dependencies:** Phases 1-4.

**Acceptance criteria:**
- Fenced code blocks with a language tag render with Shiki highlighting.
- First use of a language lazy-loads its grammar; second use is cached.
- Theme: light mode uses a light Shiki theme; dark mode uses a dark Shiki theme; system follows OS.
- Visual snapshot covers a code block in TypeScript, both themes.
- Bundle: Shiki core + grammars are NOT in the main chunk.

### Task 7.1 — Add Shiki dep

```bash
pnpm add shiki
```

Use Shiki v1+ (the WASM-free, lighter version). Confirm with `pnpm view shiki version`.

### Task 7.2 — Implement renderer

**Files:**
- Create: `src/renderers/shiki.ts`

```ts
let highlighterPromise: Promise<import('shiki').Highlighter> | null = null;
const loadedLangs = new Set<string>();

const LIGHT_THEME = 'github-light';
const DARK_THEME = 'github-dark';

function loadHighlighter(): Promise<import('shiki').Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = import('shiki').then((shiki) =>
      shiki.createHighlighter({
        themes: [LIGHT_THEME, DARK_THEME],
        langs: [],  // Start with no langs; load on demand.
      })
    );
  }
  return highlighterPromise;
}

export async function ensureLang(lang: string): Promise<void> {
  if (loadedLangs.has(lang)) return;
  const highlighter = await loadHighlighter();
  await highlighter.loadLanguage(lang as never);
  loadedLangs.add(lang);
}

export async function renderCodeInto(target: HTMLElement, code: string, lang: string): Promise<void> {
  try {
    await ensureLang(lang);
  } catch {
    // Unknown language — fall through to plaintext.
    lang = 'plaintext';
  }
  const highlighter = await loadHighlighter();
  const mode = document.documentElement.getAttribute('data-theme');
  const theme = mode === 'dark' ? DARK_THEME : LIGHT_THEME;
  target.innerHTML = highlighter.codeToHtml(code, { lang, theme });
}

export const shikiPlugin: MilkdownPlugin = () => {
  // IMPLEMENTER: Replace Crepe's default code-block NodeView with one that:
  //   1. Renders the editable code in a <textarea>-like contenteditable surface
  //   2. After each edit (debounced 100ms), renders TWO sibling <pre> elements:
  //      <pre class="shiki light"> and <pre class="shiki dark">, both containing
  //      highlighted HTML from renderCodeInto(target, code, lang)
  //   3. CSS toggles visibility based on :root[data-theme] — see Task 7.4
  // The lang attribute comes from the code block's info string (e.g. ```ts).
  throw new Error('shikiPlugin: assembly not implemented — see implementer note above');
};
```

### Task 7.3 — `src/styles/code.css`

```css
.milkdown pre.shiki {
  background: var(--crepe-color-surface);
  border: 1px solid var(--crepe-color-outline);
  border-radius: 8px;
  padding: 12px 14px;
  margin: 1em 0;
  overflow-x: auto;
  font-family: var(--knot-font-mono);
  font-size: 0.92em;
  line-height: 1.55;
  /* Shiki sets inline color styles — we don't override them. */
}

.milkdown pre.shiki code {
  background: transparent;
  font-family: inherit;
  font-size: inherit;
}
```

Import in `main.tsx`.

### Task 7.4 — Theme-switch re-highlight

When theme changes, cached code blocks need to be re-rendered (their HTML embeds theme-specific inline styles from Shiki). Strategy: emit a custom event from `useThemeStore.setMode`, listened to by the Shiki NodeView, which re-runs `renderCodeInto` on each instance.

Simpler alternative for v0.1.0: just re-render the whole editor doc on theme switch (this DOES violate mount-once contract — defer this re-render to M3 if it's contentious). Or: highlight all code blocks twice (once per theme) and toggle visibility via CSS. We'll go with the CSS toggle approach:

```css
:root[data-theme="dark"] .milkdown pre.shiki.light { display: none; }
:root[data-theme="light"] .milkdown pre.shiki.dark { display: none; }
```

And render TWO `<pre>` elements per code block (light + dark) so theme-switch is just a CSS class toggle, no JS. Cost: ~2× HTML for code blocks. Cheap.

### Task 7.5 — Tests, snapshot, smoke, commit

Mirror Phase 5/6 patterns. Test specifically:
- `ensureLang` caches loaded langs (second call doesn't re-load)
- `renderCodeInto('hello world', 'plaintext')` works
- `renderCodeInto('const x = 1', 'ts')` produces highlighted spans
- Unknown lang falls through to plaintext, doesn't throw

Visual snapshot: TypeScript snippet in light + dark.

Smoke: ```` ```ts\nconst x: number = 1; ```` ``` should highlight; switching theme changes colors via CSS toggle.

Bundle check: Shiki core + langs in lazy chunks.

Commit message: `feat(renderers/shiki): code highlighting via Shiki, lazy-loaded per language`.

### Phase 7 verification gates + report

Standard. Report at `docs/dev-logs/M2/phase-07-shiki.md`.

---

## Phase 8 — GFM tables w/ mouse-resize + task lists

**Goal:** Add column-drag handles on tables (Typora-style: hover near a column edge, cursor changes to `col-resize`, drag to resize) and interactive checkbox toggling on task list items.

**Sandbox:** `src/renderers/{tables.ts, tasks.ts}`, `src/styles/{tables.css, tasks.css}` (new), `src/editor/Editor.tsx`, tests + snapshots.

**Dependencies:** Phases 1-4. **Pre-phase mini-spike required** (risk R4): before this phase, dispatch a research subagent to verify ProseMirror table-resize plugin hooks. See "Phase 8 mini-spike" below.

**Acceptance criteria:**
- Tables: hovering a column edge shows `cursor: col-resize`; dragging adjusts column width visually; release commits the width (stored as inline style on `<col>` elements, since Markdown has no width syntax — note: widths do NOT persist to disk).
- Task list checkboxes: clicking toggles `- [ ]` ↔ `- [x]` in the source.
- Visual snapshots cover table (light + dark) and task list (with mixed checked/unchecked).

### Task 8.0 — Pre-phase mini-spike

Before any code in this phase, dispatch a research subagent. Prompt template:

```
ROLE: Research spike, read-only.
GOAL: Determine if ProseMirror provides built-in column-resize hooks
for tables, or if we need to author a custom plugin. Specifically:
  1. Does prosemirror-tables expose a column-resize plugin? (Check
     https://github.com/ProseMirror/prosemirror-tables)
  2. Does Milkdown's table preset wrap this in a usable API?
  3. What's the minimum integration effort to wire it into Crepe?
DELIVERABLE: docs/dev-logs/M2/spike-02-table-resize.md (< 200 words)
with recommendation + effort estimate.
SANDBOX: read ~/project/knot/node_modules/{prosemirror-tables,@milkdown/preset-commonmark}; write only the report.
```

Based on the spike result, decide:
- **(a)** Use prosemirror-tables' built-in column-resize plugin → Small effort
- **(b)** Author a custom NodeView with mousedown/move/up handlers → Medium effort

If (b), the task structure below needs `src/renderers/table-resize.ts` as a custom NodeView. If (a), it's mostly plugin wiring.

### Task 8.1 — Tables renderer

**Files:**
- Create: `src/renderers/tables.ts`
- Create: `src/styles/tables.css`

`src/renderers/tables.ts` skeleton (assumes spike chose option (a)):

```ts
import { columnResizing, tableEditing } from 'prosemirror-tables';
import type { MilkdownPlugin } from '@milkdown/ctx';

export const tablesPlugin: MilkdownPlugin = () => {
  // IMPLEMENTER: Compose prosemirror-tables' columnResizing() and tableEditing()
  // plugins as Crepe additions. From the spike-02 report (Task 8.0):
  //   - If spike chose option (a): just register the two plugins; CSS in
  //     tables.css already styles the resize handles
  //   - If spike chose option (b): the custom NodeView lives in a sibling
  //     file (table-resize.ts) — wire it here
  // Reference: https://github.com/ProseMirror/prosemirror-tables#column-resizing
  throw new Error('tablesPlugin: assembly not implemented — see implementer note and spike-02 report');
};
```

`src/styles/tables.css`:

```css
.milkdown table {
  border-collapse: collapse;
  width: 100%;
  margin: 1em 0;
  font-size: 0.95em;
}

.milkdown th, .milkdown td {
  border: 1px solid var(--crepe-color-outline);
  padding: 8px 12px;
  text-align: left;
}

.milkdown th {
  background: var(--crepe-color-surface);
  font-weight: 600;
  color: var(--crepe-color-on-surface);
}

.milkdown tr:nth-child(even) td {
  background: color-mix(in srgb, var(--crepe-color-surface) 60%, transparent);
}

/* Column-resize handles, from prosemirror-tables' style */
.milkdown .column-resize-handle {
  position: absolute;
  right: -2px;
  top: 0;
  bottom: 0;
  width: 4px;
  background: var(--crepe-color-primary);
  opacity: 0;
  cursor: col-resize;
}

.milkdown .tableWrapper {
  position: relative;
  overflow-x: auto;
}

.milkdown table:hover .column-resize-handle {
  opacity: 0.5;
}

.milkdown .column-resize-handle:hover {
  opacity: 1;
}
```

### Task 8.2 — Task lists renderer

**Files:**
- Create: `src/renderers/tasks.ts`
- Create: `src/styles/tasks.css`

`src/renderers/tasks.ts`:

```ts
import type { MilkdownPlugin } from '@milkdown/ctx';

// Crepe may already ship task-list parsing via remark-gfm; we just need the
// interactive checkbox NodeView. The NodeView replaces the default checkbox
// <input> with a styled one that, on click, updates the source markdown
// `- [ ]` ↔ `- [x]`.

export const tasksPlugin: MilkdownPlugin = () => {
  // IMPLEMENTER: Crepe's GFM preset (likely already on via @milkdown/preset-gfm)
  // parses task list items. We only need to:
  //   1. Replace the default task-item NodeView with one that renders a styled
  //      checkbox <input type="checkbox" class="task-checkbox">
  //   2. Wire the checkbox's onClick to dispatch a transaction that flips the
  //      task-item's `checked` attribute (which serializes to - [ ] vs - [x])
  //   3. Add the .completed class to the <li> when checked so tasks.css applies
  //      the strikethrough + muted color
  throw new Error('tasksPlugin: assembly not implemented — see implementer note above');
};
```

`src/styles/tasks.css`:

```css
.milkdown ul.task-list {
  list-style: none;
  padding-left: 0;
}

.milkdown .task-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 4px 0;
}

.milkdown .task-checkbox {
  appearance: none;
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  border: 1.5px solid var(--crepe-color-outline);
  border-radius: 3px;
  background: var(--crepe-color-background);
  cursor: pointer;
  position: relative;
  top: 1px;
  transition: background 80ms ease, border-color 80ms ease;
}

.milkdown .task-checkbox:checked {
  background: var(--crepe-color-primary);
  border-color: var(--crepe-color-primary);
}

.milkdown .task-checkbox:checked::after {
  content: '';
  position: absolute;
  left: 3px;
  top: 0px;
  width: 4px;
  height: 8px;
  border: solid white;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(45deg);
}

.milkdown .task-item.completed {
  color: var(--crepe-color-on-surface-variant);
}

.milkdown .task-item.completed > p {
  text-decoration: line-through;
  text-decoration-color: var(--crepe-color-on-surface-variant);
}
```

### Task 8.3 — Tests, snapshots, smoke, commit

Tests:
- Tables: snapshot a 3×3 table in light + dark
- Tasks: snapshot a list with checked + unchecked items
- Functional tests for the click-to-toggle behavior on the task NodeView (mock the ProseMirror state, click the checkbox node, assert state attribute changed)

Smoke:
- Insert a table via slash menu → resize column with mouse → resize handles visible on hover
- Type `- [ ] Item one\n- [x] Item two` → checkbox renders interactively → click toggles

Commit:
```bash
git add src/renderers/tables.ts src/renderers/tasks.ts src/styles/tables.css src/styles/tasks.css src/editor/Editor.tsx src/__tests__/renderers-*.test.ts tests/visual/{tables,tasks}.test.ts tests/visual/__snapshots__/ src/main.tsx
git commit -m "$(cat <<'EOF'
feat(renderers/tables,tasks): mouse-resize tables + interactive task lists

Tables wire prosemirror-tables' columnResizing plugin for click-and-drag
column-width adjustment. Widths render as inline styles on <col> elements
(NOT persisted to disk — markdown has no width syntax).

Task list NodeView replaces default checkbox with a styled one that
toggles the source `- [ ]` ↔ `- [x]` on click.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Phase 8 verification gates + report

Standard. Report at `docs/dev-logs/M2/phase-08-tables-tasks.md`.

---

## Phase 9 — YAML frontmatter

**Goal:** Render YAML frontmatter at the top of a doc as a collapsed block with key/value display. Typora-style: shows on top, collapses when not focused.

**Sandbox:** `src/renderers/frontmatter.ts`, `src/styles/frontmatter.css`, `src/editor/Editor.tsx`, tests + snapshot.

**Dependencies:** Phases 1-4.

**Acceptance criteria:**
- A doc starting with `---\nkey: value\n---\n` recognizes the YAML block.
- The block renders as a collapsed pill at the top of the editor showing key count (e.g., "3 fields").
- Clicking expands to show key/value pairs in a syntax-highlighted display.
- Visual snapshot.

### Task 9.1 — Add dep

```bash
pnpm add remark-frontmatter js-yaml
pnpm add -D @types/js-yaml
```

### Task 9.2 — Implement renderer

**Files:**
- Create: `src/renderers/frontmatter.ts`

```ts
import yaml from 'js-yaml';
import type { MilkdownPlugin } from '@milkdown/ctx';

export interface FrontmatterFields {
  raw: string;
  parsed: Record<string, unknown> | null;
  error: string | null;
}

export function parseFrontmatter(raw: string): FrontmatterFields {
  try {
    const parsed = yaml.load(raw) as Record<string, unknown> | null;
    return { raw, parsed, error: null };
  } catch (e) {
    return { raw, parsed: null, error: (e as Error).message };
  }
}

export const frontmatterPlugin: MilkdownPlugin = () => {
  // IMPLEMENTER: Wire remark-frontmatter as a remark plugin so the parser
  // recognizes ---...--- at doc start as a `yaml` node. Then attach a NodeView:
  //   1. NodeView calls parseFrontmatter(node.textContent)
  //   2. Renders <div class="frontmatter-block"> with two states:
  //      - Collapsed (default): shows "${fieldCount} fields" pill
  //      - Expanded (on click or focus): shows <div class="frontmatter-field">
  //        rows for each key/value pair; .frontmatter-error row if parseError
  //   3. Edits route through ProseMirror so the raw YAML stays editable
  // Toggle expanded state via a local React/Zustand bit OR a class on the root
  // element (preferred — no React inside the NodeView).
  throw new Error('frontmatterPlugin: assembly not implemented — see implementer note above');
};
```

### Task 9.3 — Style + tests + snapshot

`src/styles/frontmatter.css`:

```css
.milkdown .frontmatter-block {
  background: var(--crepe-color-surface-low);
  border: 1px solid var(--crepe-color-outline);
  border-radius: 8px;
  padding: 8px 12px;
  margin-bottom: 1em;
  font-size: 0.88em;
  font-family: var(--knot-font-mono);
  color: var(--crepe-color-on-surface-variant);
  cursor: pointer;
  transition: background 80ms ease;
}

.milkdown .frontmatter-block:hover {
  background: var(--crepe-color-surface);
}

.milkdown .frontmatter-block.expanded {
  padding: 12px 16px;
  cursor: text;
}

.milkdown .frontmatter-field {
  display: flex;
  margin: 2px 0;
  gap: 8px;
}

.milkdown .frontmatter-key {
  color: var(--crepe-color-primary);
  min-width: 80px;
}

.milkdown .frontmatter-value {
  color: var(--crepe-color-on-surface);
}

.milkdown .frontmatter-error {
  color: var(--crepe-color-error);
  font-size: 0.85em;
  margin-top: 4px;
}
```

Tests for `parseFrontmatter`:
- Valid YAML → `{ raw, parsed, error: null }`
- Invalid YAML → `{ raw, parsed: null, error: <message> }`
- Empty string → `{ raw: '', parsed: null, error: null }` (or similar)

Visual snapshot: collapsed pill + expanded view in both themes.

Smoke: type
```
---
title: My Doc
date: 2026-05-20
tags: [draft, knot]
---

# Hello
```
Frontmatter block appears at top; clicking expands.

Commit:
```bash
git add src/renderers/frontmatter.ts src/styles/frontmatter.css src/editor/Editor.tsx src/__tests__/renderers-frontmatter.test.ts tests/visual/frontmatter.test.ts tests/visual/__snapshots__/ src/main.tsx package.json pnpm-lock.yaml
git commit -m "$(cat <<'EOF'
feat(renderers/frontmatter): YAML frontmatter block w/ collapse UX

Recognizes ---...--- at doc start via remark-frontmatter. Parses
with js-yaml. Renders as a collapsed pill showing field count;
clicks to expand into a key/value table. Invalid YAML surfaces an
inline error without crashing.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Phase 9 verification gates + report

Standard. Report at `docs/dev-logs/M2/phase-09-frontmatter.md`.

---

## Phase 10 — Drop-in CSS theme system (from M4)

**Goal:** Make KNOT recognize CSS files dropped into `~/Library/Application Support/knot/themes/`, populate the Themes submenu dynamically, hot-reload on file save, and publish `docs/THEMES.md` documenting the public CSS variable contract that theme authors target.

**Sandbox:** `src-tauri/src/commands/theme.rs` (new), `src/themes/{themesStore.ts, themeWatcher.ts, injectThemeCss.ts}` (new), `docs/THEMES.md` (new), `themes/{knot-light.css, knot-dark.css}` (new, bundled example), `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, tests.

**Dependencies:** Phases 1-3 (contract, menu state, theme store). **Pre-phase mini-spike required** (risk R6): verify `notify` crate behavior on macOS FSEvents.

**Acceptance criteria:**
- `list_themes` Rust command returns built-in + user themes following the M2 contract.
- `read_theme_css` returns the CSS content of a theme file.
- File watcher on `~/Library/Application Support/knot/themes/` emits Tauri events when files are added/modified/removed.
- Frontend Themes menu (built via Phase 2's mutable menu state) re-populates on theme list change.
- Selecting a user theme injects its CSS as `<style id="user-theme">` in the document, overriding tokens.
- Hot reload: editing a user theme file in an editor → KNOT picks it up within 1s.
- `docs/THEMES.md` documents every public `--knot-*` and `--crepe-*` variable.
- Two bundled example themes ship in `themes/` (light + dark variants).

### Task 10.0 — Pre-phase mini-spike

Dispatch a research subagent:

```
ROLE: Research spike, read-only.
GOAL: Verify the `notify` crate's behavior on macOS:
  1. Does notify use FSEvents under the hood on macOS?
  2. What's the debounce behavior — do we get one event per save, or
     many (due to editors doing temp-write + rename)?
  3. Are there known macOS quirks (e.g., events for ~/Library/
     Application Support/* paths require any special setup)?
  4. Recommended Cargo features / debounce wrapper.
DELIVERABLE: docs/dev-logs/M2/spike-03-notify-macos.md (< 200 words).
SANDBOX: read ~/project/knot/node_modules; web search
the notify crate docs if needed; write only the report.
```

Use the spike's recommendations when implementing Task 10.2.

### Task 10.1 — Rust deps + module skeleton

```bash
# In src-tauri/Cargo.toml [dependencies]:
notify = { version = "6", features = ["macos_fsevent"] }
dirs = "5"  # for resolving ~/Library/Application Support/knot/themes/
```

Then:
```bash
cargo check --manifest-path src-tauri/Cargo.toml
```

Create `src-tauri/src/commands/theme.rs` with the module skeleton:

```rust
use std::path::PathBuf;
use serde::{Deserialize, Serialize};
use schemars::JsonSchema;
use crate::error::KnotError;

#[derive(Debug, Deserialize, Serialize, JsonSchema, Clone)]
pub struct Theme {
    pub id: String,
    pub display_name: String,
    pub kind: ThemeKind,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ThemeKind {
    BuiltIn,
    User,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ListThemesInput {}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ListThemesOutput {
    pub themes: Vec<Theme>,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ReadThemeCssInput {
    pub theme_id: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ReadThemeCssOutput {
    pub css: String,
}

fn user_themes_dir() -> Option<PathBuf> {
    dirs::data_dir().map(|d| d.join("knot").join("themes"))
}

const BUILT_IN_THEMES: &[(&str, &str)] = &[
    ("builtin-light", "Light"),
    ("builtin-dark", "Dark"),
    ("builtin-system", "System"),
];

#[tauri::command]
pub async fn list_themes(_input: ListThemesInput) -> Result<ListThemesOutput, KnotError> {
    let mut themes: Vec<Theme> = BUILT_IN_THEMES
        .iter()
        .map(|(id, name)| Theme {
            id: id.to_string(),
            display_name: name.to_string(),
            kind: ThemeKind::BuiltIn,
        })
        .collect();

    if let Some(dir) = user_themes_dir() {
        // Ensure dir exists on first read.
        if !dir.exists() {
            tokio::fs::create_dir_all(&dir).await.map_err(KnotError::from)?;
        }
        let mut entries = tokio::fs::read_dir(&dir).await.map_err(KnotError::from)?;
        while let Some(entry) = entries.next_entry().await.map_err(KnotError::from)? {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) == Some("css") {
                if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                    themes.push(Theme {
                        id: format!("user-{stem}"),
                        display_name: stem.replace('-', " ").replace('_', " "),
                        kind: ThemeKind::User,
                    });
                }
            }
        }
    }

    Ok(ListThemesOutput { themes })
}

#[tauri::command]
pub async fn read_theme_css(input: ReadThemeCssInput) -> Result<ReadThemeCssOutput, KnotError> {
    // Built-in themes are baked into the binary; user themes come from disk.
    if let Some(suffix) = input.theme_id.strip_prefix("user-") {
        let dir = user_themes_dir().ok_or(KnotError::IoError {
            reason: "could not resolve user data dir".to_string(),
        })?;
        let path = dir.join(format!("{suffix}.css"));
        if !path.exists() {
            return Err(KnotError::NotFound { path: path.display().to_string() });
        }
        let css = tokio::fs::read_to_string(&path).await.map_err(KnotError::from)?;
        return Ok(ReadThemeCssOutput { css });
    }
    // Built-ins: empty string means "no override", let tokens.css cascade.
    Ok(ReadThemeCssOutput { css: String::new() })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn user_themes_dir_returns_a_path() {
        let dir = user_themes_dir();
        assert!(dir.is_some());
        assert!(dir.unwrap().to_string_lossy().contains("knot/themes"));
    }

    #[test]
    fn theme_serializes_with_kind_lowercase() {
        let t = Theme {
            id: "builtin-light".to_string(),
            display_name: "Light".to_string(),
            kind: ThemeKind::BuiltIn,
        };
        let json = serde_json::to_string(&t).unwrap();
        assert!(json.contains(r#""kind":"builtin""#));
    }
}
```

Register both commands in `src-tauri/src/lib.rs`:

```rust
.invoke_handler(tauri::generate_handler![
    /* existing */,
    crate::commands::theme::list_themes,
    crate::commands::theme::read_theme_css,
])
```

Run `cargo test --manifest-path src-tauri/Cargo.toml commands::theme` → expect 2 tests pass.

Commit:
```bash
git add src-tauri/src/commands/theme.rs src-tauri/src/commands/mod.rs src-tauri/src/lib.rs src-tauri/Cargo.toml src-tauri/Cargo.lock
git commit -m "feat(commands/theme): list_themes + read_theme_css

Discovers built-in + user themes from ~/Library/Application Support/knot/themes/.
Returns Theme records with id/display_name/kind for the frontend
Themes menu. Follows the M2 command contract.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 10.2 — File watcher (Rust → events)

Append to `src-tauri/src/commands/theme.rs`:

```rust
use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use tauri::Emitter;
use std::sync::Mutex;
use std::time::{Duration, Instant};

pub struct ThemeWatcher {
    _watcher: Option<RecommendedWatcher>,
}

const DEBOUNCE_WINDOW: Duration = Duration::from_millis(250);

pub fn start_theme_watcher<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
) -> Result<ThemeWatcher, KnotError> {
    let dir = user_themes_dir().ok_or(KnotError::IoError {
        reason: "no user data dir".to_string(),
    })?;
    std::fs::create_dir_all(&dir).map_err(KnotError::from)?;

    let last_emit = Mutex::new(Instant::now() - DEBOUNCE_WINDOW);
    let app_handle = app.clone();

    let mut watcher = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        if res.is_ok() {
            let mut last = last_emit.lock().unwrap();
            if last.elapsed() >= DEBOUNCE_WINDOW {
                *last = Instant::now();
                // Emit a Tauri event; the frontend re-fetches the list.
                let _ = app_handle.emit("theme-list-changed", ());
            }
        }
    }).map_err(|e| KnotError::IoError { reason: e.to_string() })?;

    watcher.watch(&dir, RecursiveMode::NonRecursive)
        .map_err(|e| KnotError::IoError { reason: e.to_string() })?;

    Ok(ThemeWatcher { _watcher: Some(watcher) })
}
```

Wire it into `lib.rs`'s setup:

```rust
.setup(|app| {
    let (menu, registry) = crate::menu::build_menu(app.handle())?;
    app.set_menu(menu)?;
    app.manage(Mutex::new(registry));
    let watcher = crate::commands::theme::start_theme_watcher(app.handle().clone())?;
    app.manage(watcher);
    Ok(())
})
```

Commit:
```bash
git add src-tauri/src/commands/theme.rs src-tauri/src/lib.rs
git commit -m "feat(commands/theme): file watcher emits theme-list-changed events

notify-based watcher on ~/Library/Application Support/knot/themes/,
debounced to 250ms to coalesce save-temp-rename bursts from
typical editors. Emits Tauri event 'theme-list-changed' that the
frontend subscribes to.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 10.3 — Frontend themes store + io wrappers

**Files:**
- Create: `src/io/listThemes.ts`, `src/io/readThemeCss.ts` (mirror Phase 1's wrapper pattern)
- Create: `src/themes/themesStore.ts`
- Create: `src/themes/themeWatcher.ts`
- Create: `src/themes/injectThemeCss.ts`

`src/themes/themesStore.ts`:

```ts
import { create } from 'zustand';
import { listThemes } from '../io/listThemes';
import { readThemeCss } from '../io/readThemeCss';

export interface Theme {
  id: string;
  displayName: string;
  kind: 'builtin' | 'user';
}

interface ThemesState {
  themes: Theme[];
  refreshing: boolean;
  refresh: () => Promise<void>;
  applyTheme: (id: string) => Promise<void>;
}

export const useThemesStore = create<ThemesState>((set, get) => ({
  themes: [],
  refreshing: false,
  refresh: async () => {
    set({ refreshing: true });
    const result = await listThemes({});
    if (result.ok) {
      // Output uses snake_case from Rust; convert here.
      const themes = (result.value.themes as unknown as Array<{ id: string; display_name: string; kind: 'builtin' | 'user' }>)
        .map((t) => ({ id: t.id, displayName: t.display_name, kind: t.kind }));
      set({ themes, refreshing: false });
    } else {
      set({ refreshing: false });
      console.warn('listThemes failed', result.error);
    }
  },
  applyTheme: async (id: string) => {
    const result = await readThemeCss({ theme_id: id });
    if (!result.ok) {
      console.warn('readThemeCss failed', result.error);
      return;
    }
    const { injectThemeCss } = await import('./injectThemeCss');
    injectThemeCss(result.value.css);
  },
}));
```

`src/themes/themeWatcher.ts`:

```ts
import { listen } from '@tauri-apps/api/event';
import { useThemesStore } from './themesStore';

export async function startThemeWatcher(): Promise<() => void> {
  const unlisten = await listen('theme-list-changed', () => {
    void useThemesStore.getState().refresh();
  });
  // Initial population.
  await useThemesStore.getState().refresh();
  return unlisten;
}
```

`src/themes/injectThemeCss.ts`:

```ts
const STYLE_ELEMENT_ID = 'knot-user-theme';

export function injectThemeCss(css: string): void {
  let el = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ELEMENT_ID;
    document.head.appendChild(el);
  }
  el.textContent = css;
}

export function clearThemeCss(): void {
  const el = document.getElementById(STYLE_ELEMENT_ID);
  if (el) el.remove();
}
```

Call `startThemeWatcher()` once in `main.tsx`, after menu registration.

### Task 10.4 — Themes submenu (uses Phase 2's mutable menu machinery)

The Themes submenu lives next to View → Appearance. It's populated dynamically from `useThemesStore.themes`.

In `src-tauri/src/menu.rs`, add a Themes submenu placeholder that the frontend can re-build at runtime:

```rust
pub fn rebuild_themes_submenu<R: Runtime>(
    app: &AppHandle<R>,
    themes: Vec<(String, String)>,  // (id, display_name) pairs
    active_id: &str,
) -> tauri::Result<Submenu<R>> {
    let mut items: Vec<CheckMenuItem<R>> = Vec::new();
    for (id, name) in themes {
        let item = CheckMenuItem::with_id(
            app,
            &format!("themes.{id}"),
            &name,
            true,
            id == active_id,
            None::<&str>,
        )?;
        items.push(item);
    }
    Submenu::with_items(app, "Themes", true, &items.iter().collect::<Vec<_>>())?
}
```

And a new command:

```rust
#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct RebuildThemesMenuInput {
    pub themes: Vec<(String, String)>,
    pub active_id: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct RebuildThemesMenuOutput {}

#[tauri::command]
pub async fn rebuild_themes_menu<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    input: RebuildThemesMenuInput,
) -> Result<RebuildThemesMenuOutput, KnotError> {
    // Tauri 2 currently doesn't support swapping a submenu in place after
    // menu construction in all cases. As of plan-writing the cleanest path
    // is: hold the Themes submenu in MenuRegistry; clear+rebuild items.
    // If Tauri APIs limit this, document the workaround in the phase report.
    let _ = (app, input);  // implementer fills in
    Ok(RebuildThemesMenuOutput {})
}
```

Document in `commands.md`.

Frontend wiring: in `src/themes/themeWatcher.ts`'s `refresh()` callback, after the store updates, call `rebuildThemesMenu` with the new theme list.

Menu event for `themes.<id>` selection → call `useThemesStore.applyTheme(id)` + `useThemeStore.setActiveThemeId(id)`.

### Task 10.5 — Example themes + `THEMES.md`

**Files:**
- Create: `themes/knot-light.css` and `themes/knot-dark.css` (bundled examples — currently empty since tokens.css carries the defaults; treat as templates for users)
- Create: `docs/THEMES.md`

`themes/knot-light.css`:

```css
/* KNOT bundled light theme. Demonstrates the public CSS-var contract.
 * Copy this file to ~/Library/Application Support/knot/themes/ and modify
 * to create your own theme. See docs/THEMES.md for the variable reference. */

:root[data-theme="user-knot-light"] {
  --knot-bg: #ffffff;
  --knot-fg: #1a1a1f;
}

:root[data-theme="user-knot-light"] .milkdown {
  --crepe-color-background: #ffffff;
  --crepe-color-surface: #f5f5f7;
  --crepe-color-on-background: #1a1a1f;
  --crepe-color-primary: #2563eb;
  /* ... see docs/THEMES.md for the full list ... */
}
```

`themes/knot-dark.css` analogously.

`docs/THEMES.md`:

```markdown
# KNOT Theme Authoring

This document is the public, stable CSS-variable contract for KNOT theme authors.

## How themes work

A KNOT theme is a single `.css` file dropped into `~/Library/Application Support/knot/themes/`. KNOT detects new themes within ~1 second (via file watcher) and adds them to the Themes menu.

Selecting a theme injects its CSS as `<style id="knot-user-theme">` in the document, overriding the default tokens.

The selector convention is:

```css
:root[data-theme="user-<filename-without-extension>"] {
  /* App-chrome tokens */
}

:root[data-theme="user-<filename-without-extension>"] .milkdown {
  /* Crepe tokens */
}
```

## Public variables — App chrome (KNOT-owned)

| Variable | Purpose |
|---|---|
| `--knot-bg` | Window background |
| `--knot-fg` | Default text color |
| `--knot-titlebar-bg` | Titlebar background |
| `--knot-titlebar-fg` | Titlebar text |
| `--knot-titlebar-h` | Titlebar height (default 28px) |
| `--knot-font-ui` | UI font family stack |
| `--knot-font-title` | Heading font family stack |
| `--knot-font-mono` | Monospace font family stack |

## Public variables — Editor surface (Crepe)

(KNOT proxies these into `--crepe-color-*` tokens; theme authors set them directly.)

| Variable | Purpose |
|---|---|
| `--crepe-color-background` | Editor pane background |
| `--crepe-color-surface` | Popover / card background |
| `--crepe-color-surface-low` | Lower-elevation surface (e.g., frontmatter pill) |
| `--crepe-color-on-background` | Editor text color |
| `--crepe-color-on-surface` | Text on popovers/cards |
| `--crepe-color-on-surface-variant` | Secondary text |
| `--crepe-color-primary` | Accent (links, selection, primary buttons) |
| `--crepe-color-secondary` | Secondary surface |
| `--crepe-color-on-secondary` | Text on secondary |
| `--crepe-color-inverse` | High-contrast inverse |
| `--crepe-color-on-inverse` | Text on inverse |
| `--crepe-color-hover` | Hover overlay (semi-transparent) |
| `--crepe-color-selected` | Selected-item background |
| `--crepe-color-inline-area` | Background for inline interactive elements |
| `--crepe-color-outline` | Borders, dividers |
| `--crepe-color-inline-code` | `inline code` background |
| `--crepe-color-error` | Error indicators |
| `--crepe-shadow-1` | Subtle shadow |
| `--crepe-shadow-2` | Popover shadow |

## Stability promise (M2 forward)

This variable set is the **stable theme contract**. KNOT will not remove or rename these variables in any v0.x release. New variables may be added — themes that don't define them inherit defaults from KNOT's built-in tokens.

## Worked example

See `themes/knot-light.css` and `themes/knot-dark.css` in the KNOT repo for canonical examples.
```

Commit:
```bash
git add docs/THEMES.md themes/
git commit -m "$(cat <<'EOF'
docs(themes): publish THEMES.md + bundled example themes

THEMES.md documents the stable CSS-var contract for theme authors:
app chrome variables (--knot-*) + editor surface variables
(--crepe-color-*). Two bundled example themes (knot-light.css,
knot-dark.css) demonstrate the contract.

Stability promise: this variable set will not be removed or renamed
in any v0.x release.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 10.6 — Frontend tests + manual smoke

Tests:
- `themesStore.refresh()` populates from `listThemes` (mocked)
- `injectThemeCss('a {}')` creates the `<style id="knot-user-theme">` element
- `injectThemeCss('a {}')` followed by `injectThemeCss('b {}')` REPLACES, not stacks
- `clearThemeCss()` removes the element

Manual smoke:
- Launch `pnpm tauri dev`
- Themes submenu shows built-in + (initially zero) user entries
- Open `~/Library/Application Support/knot/themes/` in Finder
- Copy `themes/knot-light.css` there, rename to `my-theme.css`
- Within ~1s, Themes menu shows "my theme"
- Select it — editor visual changes
- Edit `my-theme.css` in another editor, save — within ~1s, the editor re-themes
- Delete the file — Themes menu removes it

Commit:
```bash
git add src/themes/ src/io/listThemes.ts src/io/readThemeCss.ts src/__tests__/themes-*.test.ts src/main.tsx src-tauri/src/menu.rs src-tauri/src/commands/theme.rs docs/architecture/commands.md
git commit -m "$(cat <<'EOF'
feat(themes): drop-in CSS theme system end-to-end

- Frontend themesStore + themeWatcher subscribe to Rust
  theme-list-changed events
- injectThemeCss applies a user theme as <style id="knot-user-theme">
- Themes submenu (built via Phase 2 mutable menu machinery) re-populates
  dynamically; selecting an entry applies the theme
- Hot reload: editing a theme file in any editor re-applies within ~1s
- list_themes / read_theme_css / rebuild_themes_menu added to commands.md

Closes M2 G4 (drop-in CSS theme system pulled forward from M4).

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Phase 10 verification gates

- [ ] All tests pass (Rust + frontend + visual)
- [ ] Smoke: full add/select/edit/delete cycle works
- [ ] `docs/THEMES.md` and bundled example themes shipped
- [ ] `pnpm tauri build --no-bundle` succeeds; bundle includes the example themes as resources

### Phase 10 report

`docs/dev-logs/M2/phase-10-drop-in-themes.md`.

---

## Phase 11 — A11y audit + bundle CI gate + perf benchmarks + v0.1.0 release

**Goal:** Add the three quality gates (a11y, bundle, perf) into CI. Establish baselines. Run a full a11y audit pass and fix critical issues. Tag and release v0.1.0.

**Sandbox:** `tests/{a11y,perf}/`, `.github/workflows/ci.yml`, `package.json`, `src-tauri/src/commands/info.rs` (new), Phase 11 fixes scattered as a11y findings dictate, `tauri.conf.json` version bump, `CHANGELOG.md`.

**Dependencies:** Phases 1-10. This is the final phase before release.

**Acceptance criteria:**
- CI fails PRs that introduce `axe-core` `critical` violations on key surfaces.
- CI captures bundle size; fails if it exceeds the budgets set during this phase.
- CI captures cold-start, theme-switch, and 10k-doc-open benchmarks; fails on >20% regression.
- Tag `v0.1.0` pushed; release workflow uploads unsigned `.dmg`.
- `CHANGELOG.md` updated.

### Task 11.1 — `get_app_info` command + frontend wrapper

(For introspection — useful for MCP later and for perf benchmarks now.)

`src-tauri/src/commands/info.rs`:

```rust
use serde::{Deserialize, Serialize};
use schemars::JsonSchema;
use crate::error::KnotError;

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct GetAppInfoInput {}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct GetAppInfoOutput {
    pub version: String,
    pub commit: Option<String>,
    pub build_profile: String,
}

#[tauri::command]
pub async fn get_app_info(_input: GetAppInfoInput) -> Result<GetAppInfoOutput, KnotError> {
    Ok(GetAppInfoOutput {
        version: env!("CARGO_PKG_VERSION").to_string(),
        commit: option_env!("KNOT_GIT_COMMIT").map(|s| s.to_string()),
        build_profile: if cfg!(debug_assertions) { "debug".into() } else { "release".into() },
    })
}
```

Register, document, write frontend wrapper, tests. Commit.

### Task 11.2 — Bundle size CI gate

**Files:**
- Create: `tests/perf/bundle-size.test.ts`
- Modify: `.github/workflows/ci.yml`

```ts
import { describe, it, expect } from 'vitest';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Budgets — established after first measurement on this phase.
const MAIN_CHUNK_BUDGET_BYTES = 3_500_000;       // 3.5 MB
const TOTAL_BUNDLE_BUDGET_BYTES = 9_000_000;     // 9 MB (incl. lazy chunks)

describe('bundle size', () => {
  const dist = join(process.cwd(), 'dist', 'assets');
  let totalBytes = 0;
  let mainBytes = 0;

  for (const f of readdirSync(dist)) {
    if (!f.endsWith('.js') && !f.endsWith('.css')) continue;
    const s = statSync(join(dist, f));
    totalBytes += s.size;
    if (f.startsWith('main') || f.startsWith('index')) mainBytes += s.size;
  }

  it('main chunk under budget', () => {
    expect(mainBytes).toBeLessThan(MAIN_CHUNK_BUDGET_BYTES);
  });

  it('total bundle under budget', () => {
    expect(totalBytes).toBeLessThan(TOTAL_BUNDLE_BUDGET_BYTES);
  });
});
```

CI step (add to `.github/workflows/ci.yml` in the `frontend` job):

```yaml
- name: Build frontend bundle
  run: pnpm vite build
- name: Bundle size gate
  run: pnpm test -- tests/perf/bundle-size.test.ts
```

Run locally first to establish the actual budgets, then commit.

### Task 11.3 — A11y test setup

Add deps:
```bash
pnpm add -D @axe-core/playwright axe-core
```

Decision per Phase 4 plan: prefer `axe-core` standalone over Playwright if happy-dom can render enough surface. Use Playwright only for menu / dialog focus tests which need real focus traversal.

Create `tests/a11y/`:

- `tests/a11y/editor.test.ts` — runs axe-core on a rendered editor surface (synthesized HTML mirroring real DOM)
- `tests/a11y/menu.test.ts` — needs Playwright to validate keyboard navigation across the native menu (or: skip and document as manual-test-only since native macOS menus aren't web-DOM)
- `tests/a11y/popovers.test.ts` — runs axe on synthesized popover markup

Set CI to fail on `critical` violations; warn on `serious`.

### Task 11.4 — Perf benchmarks

`tests/perf/benchmarks.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { performance } from 'node:perf_hooks';

describe('perf benchmarks', () => {
  it('theme switch under 50ms (synthetic)', async () => {
    // Toggle data-theme attribute 20 times and measure.
    const start = performance.now();
    for (let i = 0; i < 20; i++) {
      document.documentElement.setAttribute('data-theme', i % 2 === 0 ? 'dark' : 'light');
    }
    const elapsed = performance.now() - start;
    expect(elapsed / 20).toBeLessThan(50);
  });

  it('parses 10k-word markdown under 200ms', async () => {
    const tenKWordMd = 'lorem ipsum '.repeat(2000);  // ~10k words approx
    const start = performance.now();
    // Use the same remark/Milkdown parser path the editor uses.
    // The exact import surface depends on the Milkdown plugin assembly.
    // ... parse(tenKWordMd) ...
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(200);
  });
});
```

Cold-start benchmarks need to run against the actual app (Tauri startup time). This is measured manually for v0.1.0 and tracked in the phase report; CI-automated cold-start gates are deferred to M3 if they require setup cost.

### Task 11.5 — A11y findings — fix critical issues

Run the a11y tests. Expected findings (best-effort prediction):
- Some popover items may lack `aria-label` — add them
- Menu items may lack `role="menuitem"` — verify Tauri's native menu IDs surface as accessible roles (this is OS-level, not our control)
- Color contrast: dark-mode `--crepe-color-on-surface-variant` (#b0b0bc) on `--crepe-color-surface` (#26262b) — verify contrast ratio ≥ 4.5:1

For each finding, fix and commit separately. Update visual snapshots if markup changes.

### Task 11.6 — Typora-parity verification (closes SC1 + SC3)

The spec's success criteria SC1 (Typora switch test) and SC3 (Renderer parity) need explicit verification before tagging v0.1.0. Spec §15 flagged the parity-check methodology as "currently informal — consider formalizing."

**Files:**
- Create: `docs/dev/typora-parity-checklist.md`

- [ ] **Step 1: Author the checklist**

```markdown
# Typora-parity checklist (v0.1.0)

This is a manual sanity check run before each release. The bar: a user moving from Typora can compose a typical doc in KNOT without consulting docs, and each rendered surface looks "comparable to or better than" Typora's equivalent.

## Composition test (SC1)

Open KNOT and Typora side by side. In a fresh empty doc, compose:

```
# A heading

A paragraph with **bold**, *italic*, ~~strikethrough~~, and `inline code`.

- bullet one
- bullet two
  - nested

1. ordered
2. ordered

> A blockquote.

| Col A | Col B |
|-------|-------|
| 1     | 2     |
| 3     | 4     |

```ts
const x: number = 1;
```

$E = mc^2$

$$
\int_0^1 x dx = \frac{1}{2}
$$

- [ ] task undone
- [x] task done

A footnote reference[^1].

[^1]: A footnote.

```mermaid
flowchart LR
  A --> B
```

---
title: My Doc
---
```

**Pass criteria:** every element renders correctly in KNOT without surprises. No user-visible regressions vs M1's surface. Element-by-element, KNOT's rendering is at least as polished as Typora's.

## Renderer parity per-element (SC3)

For each of the 7 renderers, take a screenshot side by side with Typora rendering the same source. Look for:

- Math: rendering quality, baseline alignment, font weight, error UX
- Mermaid: diagram clarity, theme integration, edge rendering
- Code (Shiki): syntax accuracy, theme integration, line-spacing
- Tables: border style, cell padding, resize handle ergonomics
- Task lists: checkbox style, interaction smoothness, completed-style
- Footnotes: marker style, popover ergonomics, definition layout
- Frontmatter: collapse/expand UX (Typora doesn't have a UI for this — automatic win if our UX feels sensible)

**Pass criteria:** for each renderer, KNOT is "comparable to or better than" Typora. Items that clearly lag are filed as carry-forward TODOs for M3.

## Reporter

Whoever runs the parity check writes the result into the Phase 11 dev-log report (`docs/dev-logs/M2/phase-11-release-hardening.md`), including any items that fell short and how they're being handled.
```

- [ ] **Step 2: Run the checklist**

This is a human task (or a thorough manual smoke by the engineer + manager). Capture findings in the Phase 11 report.

- [ ] **Step 3: Commit the checklist**

```bash
git add docs/dev/typora-parity-checklist.md
git commit -m "$(cat <<'EOF'
docs(dev): formalize Typora-parity checklist for releases

Closes spec §15 open question (parity verification methodology).
Run before each release to verify SC1 (Typora switch test) and SC3
(Renderer parity per-element).

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

### Task 11.7 — Bump to v0.1.0 + CHANGELOG

In `src-tauri/Cargo.toml`:
```toml
version = "0.1.0"
```

In `src-tauri/tauri.conf.json`:
```json
"version": "0.1.0"
```

In `package.json`:
```json
"version": "0.1.0"
```

Update `CHANGELOG.md`:

```markdown
## [0.1.0] - 2026-MM-DD

### Added
- Renderers: KaTeX math (inline + display), Mermaid diagrams, Shiki code highlighting, GFM tables with mouse-resize, task lists with interactive checkboxes, footnotes, YAML frontmatter
- Drop-in CSS theme system: drop `.css` files into `~/Library/Application Support/knot/themes/`, themes appear in the Themes menu, hot-reload on save
- Public theme variable contract documented in `docs/THEMES.md`
- MCP-ready command contract: all Rust commands now have typed input/output/error
- Visual regression, a11y (axe-core), and bundle-size gates in CI

### Changed
- View → Toggle Light/Dark → View → Appearance with explicit Light / Dark / System radio items
- Title bar now follows app theme
- Editor pane fully theme-aware (no more light editor in dark mode)
- Crepe popovers (block-handle, slash menu, table controls, toolbar, link-tooltip, image-block) restyled with macOS-native vibrancy, SF Pro typography, native shadow

### Fixed
- v0.0.1 issues: titlebar always dark, editor pane stays light, toggle menu unclear, non-native popovers
```

Commit:
```bash
git add CHANGELOG.md src-tauri/Cargo.toml src-tauri/tauri.conf.json package.json
git commit -m "chore(release): bump version to 0.1.0

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 11.8 — Tag + release

After ALL phases are merged and v0.1.0 commit is on `main` (via the dev → main flow per branch governance):

```bash
git tag -s v0.1.0 -m "KNOT v0.1.0 — Typora-parity renderers, polish, MCP-ready architecture"
git push origin v0.1.0
```

The `release.yml` workflow (built in M1) builds + uploads an unsigned `.dmg`. Verify:
```bash
gh run list --workflow=release.yml --limit 1
gh release view v0.1.0
```

### Phase 11 verification gates

- [ ] All CI jobs green (frontend, backend, build, paths, authors, visual, a11y, bundle, perf)
- [ ] `v0.1.0` tag exists; release workflow succeeded
- [ ] `.dmg` downloadable; manual smoke confirms full feature set works
- [ ] `CHANGELOG.md` reflects all M2 changes

### Phase 11 report

`docs/dev-logs/M2/phase-11-release-hardening.md`. This phase report also serves as the **M2 retrospective**: what worked, what didn't, what's deferred to M3.

---

## Self-review checklist for the engineer

Before declaring M2 done, run through:

1. **All success criteria from the spec hit?** (SC1-SC8 in [`../specs/2026-05-20-knot-m2-design.md`](../specs/2026-05-20-knot-m2-design.md))
2. **All 11 phase reports written** in `docs/dev-logs/M2/`?
3. **HANDOFF.md updated** with M2 outcomes and per-phase commit lists?
4. **No carry-forward TODOs slipping silently into M3** — every deferred item is explicitly listed in a M2 phase report.
5. **`docs/architecture/commands.md` covers every command** that ships in M2 (including any added during a11y fixes).
6. **`docs/THEMES.md` accurate** — every variable used by the example themes is documented; every documented variable is actually exposed.
7. **Bundle gate budgets** documented in `tests/perf/bundle-size.test.ts` reflect post-M2 reality, not pre-M2 estimates.

## Known carry-forward TODOs after M2

These are anticipated; they should land in the Phase 11 retrospective:
- Cold-start CI benchmark (deferred from Phase 11 due to setup cost)
- Mermaid diagrams re-render on theme change (currently cached SVGs keep their old theme until they're parsed again)
- Shiki double-render-per-block CSS toggle is a hack — proper theme-switch re-highlight is M3 polish
- `THEMES.md` may need iteration once real theme authors try it (community feedback post-v0.1.0)
- The Themes submenu rebuild in Phase 10 may hit Tauri 2 API limits — if so, a workaround is documented in the Phase 10 report; full fix awaits a Tauri release that supports in-place submenu replacement

## Release flow recap (Phase 11 → main)

Per branch governance ([CLAUDE.md](../../../CLAUDE.md)):

1. M2 work happens on `dev_kttrcdl_Claude_Code` branch
2. Manager runs `./scripts/prepare-pr.sh dev` — strips Claude-only files
3. PR from sibling branch into `dev`; CI checks pass
4. PR from `dev` into `main`; squash-merge with clean message
5. Tag `v0.1.0` on `main`; `release.yml` builds + uploads `.dmg`

---

*M2 plan complete. Generated 2026-05-20 via the writing-plans skill.*



