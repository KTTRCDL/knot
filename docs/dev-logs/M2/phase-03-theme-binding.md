# M2 Phase 3: Titlebar + Editor Theme Binding

**Status:** DONE

## What was built

### Task 3.1 — TitleBarStyle Overlay in tauri.conf.json
- Added `"titleBarStyle": "Overlay"` and `"hiddenTitle": false` to the window config
- Enables CSS-var-controlled native window chrome behind the traffic lights
- Windows config: `src-tauri/tauri.conf.json`

### Task 3.2 — `set_window_background` Rust command + frontend wrapper
- **Rust:** `commands/window.rs` — validates hex `#RRGGBB` or `#RRGGBBAA` input, parses RGBA components, calls `win.set_background_color()` on the main window. Errors: `InvalidInput` (malformed hex) / `IoError` (window not found).
- **Frontend:** `src/io/setWindowBackground.ts` — Result-returning wrapper following the established io/*.ts pattern
- **Test:** 3 tests (ok, tagged-error, unexpected-shape) mirroring readFile pattern
- **Docs:** appended to `docs/architecture/commands.md`

### Task 3.3 — CSS-var override layer for Crepe + titlebar
- **`src/styles/tokens.css`:** Added `--knot-titlebar-*` chrome tokens and full `--crepe-color-*` token table (light defaults, dark `.milkdown` overrides, system-preference fallback)
- **`src/styles/titlebar.css`:** Global `.knot-titlebar` and `.knot-content` layout classes with var-based styling
- **`src/App.module.css`:** Updated `.titlebar` to use `--knot-titlebar-h`, `--knot-titlebar-bg`, and `--crepe-color-outline`
- **`src/state/theme.ts`:** Extended `setMode` with best-effort window background sync via dynamic `import('../io/setWindowBackground')` — reads `--knot-bg` from computed style, sends to Rust command
- **`src/__tests__/state-theme.test.ts`:** Added mock for `setWindowBackground` module, test verifying `setMode` doesn't throw
- **`tests/visual/editor-pane.test.ts`:** 2 visual snapshots (light/dark) for `.milkdown` scoped rendering with `.knot-content` wrapper
- **`src/main.tsx`:** Imported `titlebar.css`

## Deviations from plan

- Added `--crepe-color-outline`, `background`, and var-based height to existing `App.module.css` rather than replacing the layout with fixed-position classes
- Used `try/catch` (not just mocks) around the window background sync to degrade gracefully in test/browser environments without Tauri

## Verification

| Gate | Result |
|---|---|
| `cargo test` | 12 passed |
| `pnpm test` (unit + visual) | 48 passed across 14 files (+3 new test files) |
| `pnpm typecheck` | clean |
| `pnpm lint` | clean (0 warnings, 0 errors) |
| `cargo clippy --all-targets -- -D warnings` | clean |
| `cargo fmt --check` | clean |
| `pnpm tauri build --no-bundle` | success |

## Files changed

- `src-tauri/tauri.conf.json` — titleBarStyle Overlay + hiddenTitle
- `src-tauri/src/commands/window.rs` — new command module
- `src-tauri/src/commands/mod.rs` — module registration
- `src-tauri/src/lib.rs` — invoke handler registration
- `src/io/setWindowBackground.ts` — frontend wrapper (new)
- `src/__tests__/io-setWindowBackground.test.ts` — 3 tests (new)
- `src/styles/tokens.css` — added Crepe + titlebar tokens
- `src/styles/titlebar.css` — titlebar layout classes (new)
- `src/App.module.css` — CSS var migration in `.titlebar`
- `src/main.tsx` — import titlebar.css
- `src/state/theme.ts` — window background sync in setMode
- `src/__tests__/state-theme.test.ts` — mock + no-throw test
- `tests/visual/editor-pane.test.ts` — 2 visual snapshots (new)
- `docs/architecture/commands.md` — set_window_background contract
