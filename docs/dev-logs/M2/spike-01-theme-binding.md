# Spike 01 — Crepe theme binding

## Recommendation: (a) CSS custom-property override

Crepe's visual surface is fully tokenized as CSS variables defined on `.milkdown`, and ships a matching dark preset (`frame-dark.css`) using the same variable names. Overriding `--crepe-color-*` from a `:root[data-theme="dark"]` scope re-themes Crepe (editor pane + every popover) without remounting, so cursor position and undo history are preserved.

## Variable inventory (from `frame.css` / `frame-dark.css`)

All defined on `.milkdown`:

- Surfaces: `--crepe-color-background`, `--crepe-color-surface`, `--crepe-color-surface-low`
- Foreground: `--crepe-color-on-background`, `--crepe-color-on-surface`, `--crepe-color-on-surface-variant`
- Accents: `--crepe-color-primary`, `--crepe-color-secondary`, `--crepe-color-on-secondary`, `--crepe-color-inverse`, `--crepe-color-on-inverse`
- States: `--crepe-color-hover`, `--crepe-color-selected`, `--crepe-color-inline-area`, `--crepe-color-outline`
- Semantic: `--crepe-color-inline-code`, `--crepe-color-error`
- Shadows: `--crepe-shadow-1`, `--crepe-shadow-2` (dark variant uses white halos)
- Typography: `--crepe-font-title`, `--crepe-font-default`, `--crepe-font-code`

All slash-menu, block-handle (+), table controls, toolbar, link-tooltip and image-block styles are scoped under `.milkdown ...` (popovers mount inside the container, not portaled to `body`), so they inherit overrides automatically. `--crepe-color-diff-*` fall through to `:root` via `var(name, fallback)` and can be themed similarly.

## Hardcoded edges

- `common/diff.css` declares `--crepe-color-diff-added/removed` on `:root` with light-mode hex values — override on `:root[data-theme="dark"]` if/when diff UI is used.
- `common/image-block.css:380` uses `rgba(29,25,43,0.08)` for an image gradient overlay. Cosmetic only.
- A few `!important` rules exist (`code-mirror.css`, `image-block.css`, `table.css`) but they target `display`/`outline`, not color — no specificity trap for theming.

## Effort estimate: Small

Two changes: (1) author a `crepe-dark.css` (or extend `theme-dark.css`) redefining the variables above under `:root[data-theme="dark"]`; (2) write a CSS test asserting overrides win. No JS or remount logic required, no change to `Editor.tsx`'s mount-once contract.

## Risks / open questions

- Diff/AI features are unverified at runtime (not in M1 scope).
- Crepe minor upgrades could introduce new variables — add a smoke test or visual regression.
- `prefers-color-scheme` fallback for the `system` theme branch must also redefine the vars (mirror existing `theme-dark.css` pattern).
