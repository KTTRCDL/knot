# M2 Phase 8 -- GFM Tables w/ Mouse-Resize + Task Lists

**Status:** DONE

**Date:** 2026-05-21

## Summary

Added GFM table column-resizing (mouse-drag) and interactive task list checkboxes. Crepe already provides built-in Table and ListItem features enabled by default; this phase augments them with ProseMirror plugin integration and custom styling.

### Task 8.1 -- Tables Renderer

- Created `src/renderers/tables.ts` -- composes `columnResizingPlugin` and `tableEditingPlugin` from `@milkdown/preset-gfm` as a `MilkdownPlugin[]` array.
  - `columnResizingPlugin` -- mouse-drag column edges to resize; resize handles from prosemirror-tables appear on hover.
  - `tableEditingPlugin` -- keyboard navigation (Tab, Arrow keys) for tables.
  - Column widths are NOT persisted to disk (Markdown has no width syntax). They exist as inline styles on `<col>` elements in the rendered DOM only.
  - Column widths survive within-editor re-renders (prosemirror-tables stores them in the state).

- Created `src/styles/tables.css` with:
  - Table border-collapse, cell padding, alternating row backgrounds via `color-mix`.
  - Column-resize handle styling (`.column-resize-handle`) with `col-resize` cursor, primary colour, fade-in on hover.
  - `.tableWrapper` overflow-x for scrollable tables.
  - Table drag handle styling (from Crepe's built-in table feature).
  - GFM alignment support for `text-align: center` and `text-align: right`.

- Modified `src/editor/Editor.tsx` -- added `.use(tablesPlugin)`.
- Modified `src/main.tsx` -- imported `tables.css`.

### Task 8.2 -- Task Lists Renderer

- Created `src/renderers/tasks.ts` with:
  - `extendListItemSchemaForTask` (from `@milkdown/preset-gfm`) -- adds `checked` attribute to the list_item schema.
  - `wrapInTaskListInputRule` (from `@milkdown/preset-gfm`) -- parses `- [ ]` and `- [x]` syntax.
  - `taskConfigPlugin` -- custom plugin that sets `listItemBlockConfig.renderLabel` with KNOT-styled SVG checkbox icons (checkmark for checked, rounded-rect for unchecked).
  - Interactive click-to-toggle is already provided by Crepe's built-in `listItemBlockComponent` (enabled via `CrepeFeature.ListItem`). The component dispatches a ProseMirror transaction that flips the `checked` attribute on click.

- Created `src/styles/tasks.css` with:
  - Label wrapper styling (`.label-wrapper`) with hover effect, flex layout for checkbox icon alignment.
  - Checked/unchecked styles via `.checked`/`.unchecked` CSS classes.
  - Muted + strikethrough style for completed tasks (`.label.checked ~ .content-dom p` via CSS).
  - Read-only state styling.
  - `user-select: none` on label to prevent text selection on toggle.

### Tests

- Created `src/__tests__/renderers-tables.test.ts` (3 tests):
  - Plugin array has 2 elements.
  - Includes `columnResizingPlugin`.
  - Includes `tableEditingPlugin`.

- Created `src/__tests__/renderers-tasks.test.ts` (4 tests):
  - Plugin array has 4 elements (2 from spread + 2 more).
  - Includes `wrapInTaskListInputRule`.
  - Last element is the taskConfigPlugin function.
  - All elements are functions (valid MilkdownPlugins).

- Created `tests/visual/tables.test.ts` (2 visual snapshots):
  - 3x3 table in light mode.
  - 3x3 table in dark mode.

- Created `tests/visual/tasks.test.ts` (2 visual snapshots):
  - Mixed checked/unchecked task list in light mode.
  - Mixed checked/unchecked task list in dark mode.

## Files Changed

| File | Action |
|------|--------|
| `src/renderers/tables.ts` | CREATE |
| `src/renderers/tasks.ts` | CREATE |
| `src/styles/tables.css` | CREATE |
| `src/styles/tasks.css` | CREATE |
| `src/editor/Editor.tsx` | MODIFY -- register plugin |
| `src/main.tsx` | MODIFY -- import CSS |
| `src/__tests__/renderers-tables.test.ts` | CREATE |
| `src/__tests__/renderers-tasks.test.ts` | CREATE |
| `tests/visual/tables.test.ts` | CREATE |
| `tests/visual/tasks.test.ts` | CREATE |
| `tests/visual/__snapshots__/tables.test.ts.snap` | CREATE |
| `tests/visual/__snapshots__/tasks.test.ts.snap` | CREATE |

## Verification

| Gate | Result |
|------|--------|
| `pnpm test` (98 tests, 27 files) | PASS |
| `pnpm test:visual` (29 tests, 9 files) | PASS |
| `pnpm typecheck` | PASS |
| `pnpm lint` (0 warnings) | PASS |

## Notable Findings

1. **No prosemirror-tables dependency needed:** `@milkdown/preset-gfm` already provides `columnResizingPlugin` and `tableEditingPlugin` as Milkdown `$Prose` wrappers around the underlying prosemirror-tables. No direct dependency on prosemirror-tables was needed.

2. **Crepe's ListItem feature handles interaction:** The built-in `CrepeFeature.ListItem` (enabled by default) provides a `listItemBlockComponent` (Vue-based) that renders list item labels and handles click-to-toggle for task checkboxes. Our custom `taskConfigPlugin` only configures the SVG icon rendering.

3. **$NodeSchema spread pattern:** `extendListItemSchemaForTask` returns a `$NodeSchema<"list_item">` which is an array-like type with a `.node` property. It must be spread (`...`) into the `MilkdownPlugin[]` array since it's a bundle of 2 plugins (a `$Ctx` + a `$Node`).

4. **Column widths in-memory only:** prosemirror-tables stores column widths in ProseMirror state attributes (inline styles on `<col>` elements). These are NOT persisted to the Markdown file -- GFM has no column-width syntax. This is the expected Typora-parity behavior.

5. **No mini-spike needed:** The plan recommended a pre-phase mini-spike to verify prosemirror-tables column-resize hooks. Since `@milkdown/preset-gfm` already wraps these as Milkdown `$Prose` plugins, the integration proved straightforward without a separate research phase.
