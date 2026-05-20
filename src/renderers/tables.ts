/**
 * KNOT GFM tables with mouse-resize columns.
 *
 * Augments Crepe's built-in table feature with column-resizing
 * (drag column edges to adjust width) and table-editing keybindings.
 *
 * Column widths are NOT persisted to disk — Markdown has no width syntax.
 * Widths exist only as inline styles on <col> elements in the rendered DOM.
 */

import { columnResizingPlugin, tableEditingPlugin } from '@milkdown/preset-gfm';
import type { MilkdownPlugin } from '@milkdown/ctx';

/**
 * Milkdown plugin array enabling ProseMirror table column resizing
 * (mouse-drag column edges) and table editing keybindings.
 *
 * Usage: `editor.use(tablesPlugin)` or spread into Crepe config.
 */
export const tablesPlugin: MilkdownPlugin[] = [
  columnResizingPlugin,
  tableEditingPlugin,
];
