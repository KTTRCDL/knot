# M2 Phase 4 — macOS-native Popover Styling

**Status:** DONE

**Date:** 2026-05-21

## Summary

Implemented macOS-native popover styling for all Crepe overlay surfaces. CSS-only phase — no Rust changes.

### Task 4.1 — SF Pro typography stack

- Updated `src/styles/typography.css` with SF Pro / SF Display / SF Mono font stack, `font-feature-settings`, and `-webkit-font-smoothing` on `body` and `.milkdown`.
- Added `--knot-font-title` token and `--crepe-font-default` / `--crepe-font-title` / `--crepe-font-code` bindings in `src/styles/tokens.css`.

### Task 4.2 — Native popover surface

- Created `src/styles/popovers.css` with macOS-native styling (vibrancy backdrop-filter, native shadow, 10px corner radius, scale-in animation with `prefers-reduced-motion` respect).
- Added `import './styles/popovers.css'` to `src/main.tsx`.
- Created 8 visual regression snapshots (4 popover kinds x 2 themes) in `tests/visual/popovers.test.ts`.
- **Corrected selectors from spec based on Crepe DOM inspection:** Crepe does not use tippy.js, uses `[data-show]` (not `[data-state]`), and does not have `milkdown-table-controls` or `milkdown-image-block-menu` classes. Please note that the actual DOM inspection was not done visually through the app; instead, it was done from the source code and CSS vendored files of the `@milkdown/crepe` package.

## Verification

| Gate | Result |
|------|--------|
| `pnpm test` (56 tests) | PASS |
| `pnpm test:visual` (13 tests) | PASS |
| `pnpm typecheck` | PASS |
| `pnpm lint` (0 warnings) | PASS |
| `cargo test` (12 tests) | PASS |
| `pnpm tauri build --no-bundle` | PASS |

## Deviations from plan

- **Selectors adjusted** per actual Crepe DOM inspection:
  - Removed `[data-tippy-root] > .tippy-box` (Crepe doesn't use tippy.js)
  - Removed `.milkdown-table-controls` and `.milkdown-image-block-menu` (don't exist in Crepe)
  - Changed `[data-state="visible"]` to `[data-show='true']` (Crepe's actual visibility attribute)
  - Changed `.milkdown-block-handle-add` to `.milkdown-block-handle .operation-item` (actual child class)
  - Changed `[role="menuitem"]` to `.milkdown-slash-menu .menu-groups .menu-group li` (actual selector)
  - Changed `aria-selected="true"` to `.active` class (Crepe's actual selected class)
- Included `.milkdown-link-preview > .link-preview` and `.milkdown-link-edit > .link-edit` in popover surface (bonus — covers link preview/edit surfaces)

## Commits

- `20290a3` — style(typography): adopt SF Pro / SF Mono stack for native macOS feel
- `0c5ad08` — style(popovers): macOS-native styling for all Crepe overlays
