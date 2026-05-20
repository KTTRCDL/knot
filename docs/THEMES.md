# KNOT Theme System

KNOT supports drop-in CSS themes. You can create your own theme by placing a `.css`
file in the user themes directory. The file must define CSS custom properties
(variables) on the `:root` selector.

## Theme directory

| Context | Path |
|---------|------|
| User themes (macOS) | `~/Library/Application Support/knot/themes/` |

Create this directory if it does not exist, then drop `.css` files into it.

## Built-in themes

KNOT ships three built-in themes that are always available:

| Theme ID | Description |
|----------|-------------|
| `builtin-system` | Follows the OS appearance (light/dark) |
| `builtin-light` | Light mode |
| `builtin-dark` | Dark mode |

Built-in themes cannot be overridden or removed.

## Public CSS variable contract

User themes may set any of the following variables on `:root`. All are optional;
KNOT falls back to its built-in palette for any missing variable.

### App chrome

| Variable | Default (light) | Purpose |
|----------|-----------------|---------|
| `--knot-bg` | `#ffffff` | Main window background |
| `--knot-fg` | `#1a1a1f` | Main text / foreground color |
| `--knot-titlebar-bg` | `--knot-bg` | Title bar background |
| `--knot-titlebar-fg` | `--knot-fg` | Title bar text color |
| `--knot-font-mono` | platform default | Monospace font for frontmatter, code |

### Crepe (editor surface)

These variables control the Milkdown / Crepe editor appearance:

| Variable | Default (light) | Purpose |
|----------|-----------------|---------|
| `--crepe-color-background` | `--knot-bg` | Editor canvas background |
| `--crepe-color-surface` | `#f5f5f7` | Popovers, menus, block handles |
| `--crepe-color-surface-low` | `#ebebef` | Lower-level surfaces (e.g. frontmatter pill) |
| `--crepe-color-on-background` | `--knot-fg` | Text on editor background |
| `--crepe-color-on-surface` | `--knot-fg` | Text on popovers / menus |
| `--crepe-color-on-surface-variant` | `#555562` | Secondary text (e.g. field labels) |
| `--crepe-color-primary` | `#2563eb` | Accent / link / active selection |
| `--crepe-color-secondary` | `#eef0f4` | Secondary button backgrounds |
| `--crepe-color-on-secondary` | `--knot-fg` | Text on secondary backgrounds |
| `--crepe-color-inverse` | `--knot-fg` | Inverse text color |
| `--crepe-color-on-inverse` | `--knot-bg` | Background for inverse elements |
| `--crepe-color-hover` | `rgba(0,0,0,0.04)` | Hover overlay |
| `--crepe-color-selected` | `rgba(37,99,235,0.16)` | Selected / highlighted items |
| `--crepe-color-inline-area` | `#f3f3f6` | Inline code / math background |
| `--crepe-color-outline` | `#d4d4dc` | Borders, separators, dividers |
| `--crepe-color-inline-code` | `#e6f0ff` | Inline code block tint |
| `--crepe-color-error` | `#c0392b` | Error text and indicators |
| `--crepe-shadow-1` | `0 1px 2px rgba(0,0,0,0.06)` | Small shadow (tooltips) |
| `--crepe-shadow-2` | `0 4px 16px rgba(0,0,0,0.08)` | Large shadow (modals) |

## Examples

Two example themes are provided in the `themes/` directory of this repository:

- `themes/knot-light.css` -- the default light palette
- `themes/knot-dark.css` -- the default dark palette

Copy or symlink these to `~/Library/Application Support/knot/themes/` to try them.

## Hot reload

Themes directory is watched by a file watcher. Adding, removing, or modifying a
`.css` file in the themes directory triggers a `theme-list-changed` event. The
frontend refreshes the theme list automatically -- no restart required.

## Limitations

- User themes apply to the `:root` selector only. Media-query-based themes
  (e.g. `prefers-color-scheme`) are not supported for user themes; use the
  built-in System mode if you need OS-aware switching.
- CSS variables defined in user themes override KNOT's built-in defaults but do
  not cascade to nested elements. Selectors like `:root .milkdown` are not
  supported.
