# Phase 10 — Drop-in CSS Theme System

**Completed:** 2026-05-21

## What was built

1. **Rust theme module** (`src-tauri/src/commands/theme.rs`) with three commands:
   - `list_themes` — returns built-in themes (System/Light/Dark) plus user themes discovered from `~/Library/Application Support/knot/themes/`
   - `read_theme_css` — reads CSS content of a user theme; returns empty for built-in themes
   - `start_theme_watcher` — spawns a background thread using the `notify` crate that watches the themes directory with 250ms debounce, emitting `theme-list-changed` Tauri events

2. **Rust deps:** `notify = "7"` and `dirs = "5"` added to `Cargo.toml`

3. **Frontend io wrappers:** `src/io/listThemes.ts`, `src/io/readThemeCss.ts` following the M2 contract

4. **Frontend themes module:**
   - `src/themes/themesStore.ts` — Zustand store with theme list, loading state, error handling
   - `src/themes/themeWatcher.ts` — initial load + Tauri event subscription
   - `src/themes/injectThemeCss.ts` — injects/clears `<style id="knot-user-theme">` in `<head>`

5. **App wiring:**
   - `src/main.tsx` calls `startThemeWatcher()` on init
   - `src/state/theme.ts` `setMode` and `setActiveThemeId` call `syncUserThemeCss()` which injects user CSS or clears injected style

6. **Example themes:** `themes/knot-light.css`, `themes/knot-dark.css`

7. **Documentation:** `docs/THEMES.md` documenting the full CSS variable contract; `docs/architecture/commands.md` updated with theme commands

## Deviations from plan

- Removed separate `/simplify` pass (manager performed analysis directly).
- `start_theme_watcher` returns `Result<(), KnotError>` (no Output struct, following the plan's own exception for void returns).
- `list_themes` Input struct is `ListThemesInput {}` but the frontend wrapper accepts optional input for forwards-compatibility.

## Verification

- `pnpm test` — 128 tests pass (34 files)
- `pnpm test:visual` — 35 tests pass (11 files)
- `pnpm typecheck` — clean
- `pnpm lint` — 0 warnings
- `cargo test` — 17 tests pass
- `cargo clippy -- -D warnings` — clean
- `cargo fmt --check` — clean

## Files changed

| File | Action |
|---|---|
| `src-tauri/Cargo.toml` | **MODIFY** (add notify, dirs deps) |
| `src-tauri/src/commands/theme.rs` | **CREATE** |
| `src-tauri/src/commands/mod.rs` | **MODIFY** (add theme module) |
| `src-tauri/src/lib.rs` | **MODIFY** (register theme commands) |
| `src/io/listThemes.ts` | **CREATE** |
| `src/io/readThemeCss.ts` | **CREATE** |
| `src/themes/themesStore.ts` | **CREATE** |
| `src/themes/themeWatcher.ts` | **CREATE** |
| `src/themes/injectThemeCss.ts` | **CREATE** |
| `src/main.tsx` | **MODIFY** (wire startThemeWatcher) |
| `src/state/theme.ts` | **MODIFY** (add syncUserThemeCss) |
| `themes/knot-light.css` | **CREATE** |
| `themes/knot-dark.css` | **CREATE** |
| `docs/THEMES.md` | **CREATE** |
| `docs/architecture/commands.md` | **MODIFY** (add theme commands) |
| `src/__tests__/inject-theme-css.test.ts` | **CREATE** |
| `src/__tests__/themes-store.test.ts` | **CREATE** |
| `src/__tests__/io-listThemes.test.ts` | **CREATE** |
| `src/__tests__/io-readThemeCss.test.ts` | **CREATE** |
| `tests/visual/theme-injection.test.ts` | **CREATE** |
| `tests/visual/__snapshots__/theme-injection.test.ts.snap` | **CREATE** |
