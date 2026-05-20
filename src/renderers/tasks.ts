/**
 * KNOT interactive task list checkboxes.
 *
 * Task list rendering is handled by Crepe's built-in ListItem feature
 * (enabled by default), which provides:
 *  - Parsing of `- [ ]` and `- [x]` via GFM input rules
 *  - Interactive click-to-toggle via listItemBlockComponent
 *  - Customizable icons via ListItemConfig
 *
 * This module exports a plugin that configures the checkbox icons
 * (integrating with the app's CSS-var colour tokens) for visual
 * consistency. The actual ProseMirror interaction (dispatch transaction
 * on click) is handled by the listItemBlockComponent.
 */

import type { Ctx, MilkdownPlugin } from '@milkdown/ctx';
import { listItemBlockConfig } from '@milkdown/kit/component/list-item-block';
import {
  extendListItemSchemaForTask,
  wrapInTaskListInputRule,
} from '@milkdown/preset-gfm';

/**
 * SVG check icon (white checkmark on primary background) styled via
 * CSS variables so it inherits the app theme.
 */
const CHECKED_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>';

const UNCHECKED_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>';

/**
 * Custom Milkdown plugin that sets the list-item-block config with KNOT
 * task checkbox icons. Called as a MilkdownPlugin function.
 */
function taskConfigPlugin(ctx: Ctx): () => void {
  return () => {
    ctx.set(listItemBlockConfig.key, {
      renderLabel: ({ label, listType, checked }) => {
        if (checked == null) {
          // Regular list item (bullet or ordered)
          if (listType === 'bullet') return '';
          return label;
        }
        return checked ? CHECKED_ICON_SVG : UNCHECKED_ICON_SVG;
      },
    });
  };
}

/**
 * Milkdown plugin enabling GFM task list parsing + interactive
 * checkboxes with KNOT-styled icons.
 *
 * Composes:
 *  1. `extendListItemSchemaForTask` — adds `checked` attribute to
 *     list_item schema so `- [ ]` / `- [x]` is represented
 *  2. `wrapInTaskListInputRule` — parses `- [ ]` and `- [x]` syntax
 *  3. Custom icon config — task checkboxes match the app theme
 */
export const tasksPlugin: MilkdownPlugin[] = [
  ...extendListItemSchemaForTask,
  wrapInTaskListInputRule,
  taskConfigPlugin,
];
