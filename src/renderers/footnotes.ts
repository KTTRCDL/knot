/**
 * KNOT footnotes renderer.
 *
 * Provides:
 *  - `Footnote` interface and `indexFootnotes` helper
 *  - `footnotePlugin` — Milkdown plugin array for footnote reference/definition rendering
 */

// ---------------------------------------------------------------------------
//  Index helper
// ---------------------------------------------------------------------------

export interface Footnote {
  id: string;
  label: string;
  contentHtml: string;
}

/**
 * Build a lookup map from an array of Footnote objects, keyed by label.
 * Duplicate labels overwrite (last wins).
 */
export function indexFootnotes(definitions: Footnote[]): Map<string, Footnote> {
  const map = new Map<string, Footnote>();
  for (const f of definitions) {
    map.set(f.label, f);
  }
  return map;
}

// ---------------------------------------------------------------------------
//  Milkdown plugin
// ---------------------------------------------------------------------------

import { $node, $view } from '@milkdown/utils';
import type { Node } from '@milkdown/prose/model';
import type { NodeViewConstructor } from '@milkdown/prose/view';
import type { Ctx, MilkdownPlugin } from '@milkdown/ctx';
import { remarkPluginsCtx } from '@milkdown/core';
import remarkFootnotes from 'remark-footnotes';

// Node type identifiers
const FN_REF_ID = 'knot_footnote_ref';
const FN_DEF_ID = 'knot_footnote_def';

// ===== Footnote reference node schema =====

export const footnoteRefSchema = $node(FN_REF_ID, () => ({
  group: 'inline',
  inline: true,
  draggable: false,
  atom: true,
  attrs: {
    label: { default: '' },
    count: { default: 1 },
    contentHtml: { default: '' },
  },
  parseDOM: [
    {
      tag: `sup[data-type="${FN_REF_ID}"]`,
      getAttrs: (dom) => ({
        label: (dom as HTMLElement).dataset.label ?? '',
        count: Number((dom as HTMLElement).dataset.count ?? 1),
        contentHtml: (dom as HTMLElement).dataset.contentHtml ?? '',
      }),
    },
  ],
  toDOM: (node) => {
    const dom = document.createElement('sup');
    dom.dataset.type = FN_REF_ID;
    dom.dataset.label = (node as Node).attrs.label;
    dom.dataset.count = String((node as Node).attrs.count);
    dom.dataset.contentHtml = (node as Node).attrs.contentHtml;
    dom.textContent = `[${(node as Node).attrs.count}]`;
    dom.className = 'footnote-ref';
    return dom;
  },
  parseMarkdown: {
    match: (node) => node.type === 'footnoteReference',
    runner: (state, node, type) => {
      const n = node as { label?: string };
      state.addNode(type, { label: n.label ?? '' });
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === FN_REF_ID,
    runner: (state, node) => {
      state.addNode('footnoteReference', undefined, (node as Node).attrs.label);
    },
  },
}));

// ===== Footnote definition node schema =====

export const footnoteDefSchema = $node(FN_DEF_ID, () => ({
  group: 'block',
  draggable: false,
  attrs: {
    label: { default: '' },
    contentHtml: { default: '' },
  },
  parseDOM: [
    {
      tag: `li[data-type="${FN_DEF_ID}"]`,
      getAttrs: (dom) => ({
        label: (dom as HTMLElement).dataset.label ?? '',
        contentHtml: (dom as HTMLElement).dataset.contentHtml ?? '',
      }),
    },
  ],
  toDOM: (node) => {
    const dom = document.createElement('li');
    dom.dataset.type = FN_DEF_ID;
    dom.dataset.label = (node as Node).attrs.label;
    dom.dataset.contentHtml = (node as Node).attrs.contentHtml;
    dom.className = 'footnote-definition';
    dom.textContent = (node as Node).attrs.contentHtml;
    return dom;
  },
  parseMarkdown: {
    match: (node) => node.type === 'footnoteDefinition',
    runner: (state, node, type) => {
      const n = node as { label?: string; children?: Array<{ value?: string }> };
      const label = n.label ?? '';
      const contentHtml =
        n.children?.map((c) => c.value ?? '').join(' ') ?? '';
      state.addNode(type, { label, contentHtml });
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === FN_DEF_ID,
    runner: (state, node) => {
      state.addNode('footnoteDefinition', undefined, (node as Node).attrs.label);
    },
  },
}));

// ===== Remark plugin for remark-footnotes =====

const remarkFootnotesPlugin: MilkdownPlugin = (ctx: Ctx) => {
  return () => {
    ctx.update(remarkPluginsCtx, (prev) => [
      ...prev,
      // Cast needed: remark-footnotes@4 uses unified@10/mdast@3 types
      // but Milkdown's remarkPluginsCtx expects unified@11/mdast@4 types.
      // At runtime the plugin works correctly regardless of version skew.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      { plugin: remarkFootnotes, options: {} } as any,
    ]);
  };
};

// ===== NodeViews =====

const footnoteRefView = $view(footnoteRefSchema, (): NodeViewConstructor => {
  return (node) => {
    const dom = document.createElement('sup');
    dom.className = 'footnote-ref';
    dom.dataset.type = FN_REF_ID;
    dom.dataset.label = node.attrs.label;
    dom.dataset.count = String(node.attrs.count);
    dom.dataset.contentHtml = node.attrs.contentHtml;
    dom.textContent = `[${node.attrs.count}]`;
    dom.title = node.attrs.contentHtml || `Footnote ${node.attrs.label}`;

    return {
      dom,
      update: (updatedNode) => {
        const changed =
          updatedNode.attrs.label !== node.attrs.label ||
          updatedNode.attrs.count !== node.attrs.count ||
          updatedNode.attrs.contentHtml !== node.attrs.contentHtml;
        if (changed) {
          dom.dataset.label = updatedNode.attrs.label;
          dom.dataset.count = String(updatedNode.attrs.count);
          dom.dataset.contentHtml = updatedNode.attrs.contentHtml;
          dom.textContent = `[${updatedNode.attrs.count}]`;
          dom.title =
            updatedNode.attrs.contentHtml ||
            `Footnote ${updatedNode.attrs.label}`;
        }
        return true;
      },
      destroy: () => {
        dom.remove();
      },
    };
  };
});

const footnoteDefView = $view(footnoteDefSchema, (): NodeViewConstructor => {
  return (node) => {
    const dom = document.createElement('li');
    dom.className = 'footnote-definition';
    dom.dataset.type = FN_DEF_ID;
    dom.dataset.label = node.attrs.label;
    dom.dataset.contentHtml = node.attrs.contentHtml;
    dom.textContent = node.attrs.contentHtml;

    return {
      dom,
      update: (updatedNode) => {
        const changed =
          updatedNode.attrs.label !== node.attrs.label ||
          updatedNode.attrs.contentHtml !== node.attrs.contentHtml;
        if (changed) {
          dom.dataset.label = updatedNode.attrs.label;
          dom.dataset.contentHtml = updatedNode.attrs.contentHtml;
          dom.textContent = updatedNode.attrs.contentHtml;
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
 * Milkdown plugin array enabling footnote references ([^1]) and definitions.
 *
 * Usage: `editor.use(footnotePlugin)` or spread into `Crepe` config.
 */
export const footnotePlugin: MilkdownPlugin[] = [
  remarkFootnotesPlugin,
  footnoteRefSchema,
  footnoteDefSchema,
  footnoteRefView,
  footnoteDefView,
];
