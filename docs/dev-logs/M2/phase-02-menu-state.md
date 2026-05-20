# M2 Phase 2: Mutable menu state + multi-choice theme menu

**Status:** DONE

## What was built

### Task 2.1 — `menu.rs` refactored for mutable items
- `ThemeMode` enum (`Light`, `Dark`, `System`) with `serde(rename_all = "lowercase")`
- `MenuRegistry` struct holding `CheckMenuItem<Wry>` handles for each theme mode
- `build_menu()` now returns `(Menu<Wry>, MenuRegistry)` — Appearance submenu with three radio items under View
- `set_theme_mode` Tauri command that updates check states on the native menu
- Registry stored as `Mutex<MenuRegistry>` in Tauri managed state
- Inline test for ThemeMode serialization

### Task 2.2 — Frontend theme state slice
- `src/state/theme.ts`: Zustand store with `mode`, `activeThemeId`, `setMode`, `setActiveThemeId`
- Persists to localStorage (`knot.theme.mode`, `knot.theme.activeThemeId`)
- Applies `data-theme` attribute on store creation and every `setMode` call
- Exported `loadInitialMode`/`loadInitialThemeId` helpers for testability

### Task 2.3 — Two-way menu-to-store sync
- `src/menu/themeMenuSync.ts`: subscribes to Zustand store, calls `set_theme_mode` on Rust side when mode changes
- `App.tsx`: menu event handlers route `view.theme.{light,dark,system}` to `useThemeStore.setMode()`
- `main.tsx`: initializes `syncThemeMenuToStore()` after app mounts

### Task 2.4 — Visual regression test infrastructure
- `tests/visual/` with happy-dom setup, `renderSnapshot` helper
- Multi-project vitest config (`unit` + `visual` projects)
- First snapshots for theme mode states (light, dark, system)
- `test:visual` and `test:visual:update` npm scripts

## Deviations from plan

- `menuEvents.ts` was not modified (it's a generic dispatcher; actual handler registration is in `App.tsx`)
- Used `vi.isolateModulesAsync` initially for hydration test but switched to exported `loadInitialMode` helper (vitest module caching prevents dynamic re-import)
- Used concrete `Wry` type throughout instead of generic `R: Runtime` (matches existing codebase pattern)
- Include pattern fixed to `src/**/*.{test,spec}.?(c|m)[jt]s?(x)` to match `.tsx` test files

## Carry-forward TODOs

- Old `src/styles/theme.ts` (`toggleTheme`, `restoreThemeFromStorage`) still exists and is used by `main.tsx` for backward compat — consider removing in a later phase
- The `Appearance` submenu currently has no accelerator keys — consider adding keyboard shortcuts in a follow-up
- Visual regression tests are minimal — expand coverage when new UI components are added

## Verification

| Gate | Result |
|---|---|
| `cargo test` | 12 passed |
| `pnpm test` | 42 passed |
| `pnpm test:visual` | 3 passed |
| `pnpm typecheck` | clean |
| `pnpm lint` | clean |
| `cargo clippy -- -D warnings` | clean |
| `cargo fmt --check` | clean |
