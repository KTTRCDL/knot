/**
 * KNOT YAML frontmatter renderer.
 *
 * Provides:
 *  - `parseFrontmatter()` — parse raw YAML string into structured fields
 *  - `frontmatterPlugin` — Milkdown plugin array for YAML frontmatter
 *    (`---\nkey: value\n---`) rendering as a collapsed/expandable pill
 *    at the document top.
 */

import { $node, $view } from '@milkdown/utils';
import type { Node } from '@milkdown/prose/model';
import type { NodeViewConstructor } from '@milkdown/prose/view';
import type { Ctx, MilkdownPlugin } from '@milkdown/ctx';
import { remarkPluginsCtx } from '@milkdown/core';
import remarkFrontmatter from 'remark-frontmatter';
import yaml from 'js-yaml';

// ---------------------------------------------------------------------------
//  Parse helper
// ---------------------------------------------------------------------------

export interface FrontmatterFields {
  raw: string;
  parsed: Record<string, unknown> | null;
  error: string | null;
}

export function parseFrontmatter(raw: string): FrontmatterFields {
  try {
    const result = yaml.load(raw);
    const parsed = (result != null ? result : null) as Record<string, unknown> | null;
    return { raw, parsed, error: null };
  } catch (e) {
    return { raw, parsed: null, error: (e as Error).message };
  }
}

// ---------------------------------------------------------------------------
//  Milkdown plugin
// ---------------------------------------------------------------------------

const KNOT_FRONTMATTER_ID = 'knot_frontmatter';

// ===== Node schema =====

export const frontmatterSchema = $node(KNOT_FRONTMATTER_ID, () => ({
  group: 'block',
  draggable: false,
  attrs: {
    value: { default: '' },
  },
  parseDOM: [
    {
      tag: `div[data-type="${KNOT_FRONTMATTER_ID}"]`,
      getAttrs: (dom) => ({
        value: (dom as HTMLElement).dataset.value ?? '',
      }),
    },
  ],
  toDOM: (node) => {
    const dom = document.createElement('div');
    dom.dataset.type = KNOT_FRONTMATTER_ID;
    dom.dataset.value = (node as Node).attrs.value;
    return dom;
  },
  parseMarkdown: {
    match: (node) => node.type === 'yaml',
    runner: (state, node, type) => {
      state.addNode(type, { value: (node as { value?: string }).value ?? '' });
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === KNOT_FRONTMATTER_ID,
    runner: (state, node) => {
      state.addNode('yaml', undefined, (node as Node).attrs.value);
    },
  },
}));

// ===== Remark plugin: wire remark-frontmatter =====

const remarkFrontmatterPlugin: MilkdownPlugin = (ctx: Ctx) => {
  return () => {
    ctx.update(remarkPluginsCtx, (prev) => [
      ...prev,
      // Cast needed: remark-frontmatter@5 uses unified types that may not
      // perfectly align with Milkdown's expected remark plugin shape,
      // but works correctly at runtime regardless of version skew.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      { plugin: remarkFrontmatter, options: ['yaml'] } as any,
    ]);
  };
};

// ===== NodeView =====

const frontmatterView = $view(frontmatterSchema, (): NodeViewConstructor => {
  return (node) => {
    let currentValue = node.attrs.value as string;
    let expanded = false;

    const dom = document.createElement('div');
    dom.className = 'frontmatter-block';
    dom.dataset.type = KNOT_FRONTMATTER_ID;

    const render = () => {
      const result = parseFrontmatter(currentValue);

      if (!expanded) {
        // Collapsed: show field count or error indicator
        let summary: string;
        if (result.parsed) {
          const count = Object.keys(result.parsed).length;
          summary = `${count} field${count !== 1 ? 's' : ''}`;
        } else if (result.error) {
          summary = 'YAML error';
        } else {
          summary = '0 fields';
        }
        dom.innerHTML = `<span class="frontmatter-summary">${summary}</span>`;
        dom.classList.remove('expanded');
      } else {
        // Expanded: show key/value pairs
        let html = '';
        if (result.parsed) {
          for (const [key, value] of Object.entries(result.parsed)) {
            const display = typeof value === 'string' ? value : JSON.stringify(value);
            html += `<div class="frontmatter-field"><span class="frontmatter-key">${key}</span><span class="frontmatter-value">${display}</span></div>`;
          }
        }
        if (result.error) {
          html += `<div class="frontmatter-error">${result.error}</div>`;
        }
        dom.innerHTML = html || '<em class="frontmatter-empty">(empty)</em>';
        dom.classList.add('expanded');
      }
    };

    render();

    dom.addEventListener('click', (e) => {
      expanded = !expanded;
      render();
      e.stopPropagation();
    });

    return {
      dom,
      update: (updatedNode) => {
        const newValue = updatedNode.attrs.value as string;
        if (newValue !== currentValue) {
          currentValue = newValue;
          render();
        }
        return true;
      },
      destroy: () => {
        dom.remove();
      },
    };
  };
});

// ===== Composed plugin array =====

/**
 * Milkdown plugin array enabling YAML frontmatter (`---\nkey: value\n---`)
 * rendering as a collapsed pill that expands on click to show key/value pairs.
 *
 * Usage: `editor.use(frontmatterPlugin)` or spread into `Crepe` config.
 */
export const frontmatterPlugin: MilkdownPlugin[] = [
  remarkFrontmatterPlugin,
  frontmatterSchema,
  frontmatterView,
];
