/**
 * KNOT footnotes renderer.
 *
 * Provides:
 *  - `Footnote` interface and `indexFootnotes` helper
 *  - `footnotePlugin` — Milkdown plugin array for footnote reference/definition rendering
 */

import { $node, $view } from '@milkdown/utils';
import type { Node } from '@milkdown/prose/model';
import type { NodeViewConstructor } from '@milkdown/prose/view';
import type { Ctx, MilkdownPlugin } from '@milkdown/ctx';
import { remarkPluginsCtx } from '@milkdown/core';
import remarkFootnotes from 'remark-footnotes';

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
    let currentLabel = node.attrs.label;
    let currentCount = node.attrs.count;
    let currentContentHtml = node.attrs.contentHtml;

    const dom = document.createElement('sup');
    dom.className = 'footnote-ref';
    dom.dataset.type = FN_REF_ID;
    dom.dataset.label = currentLabel;
    dom.dataset.count = String(currentCount);
    dom.dataset.contentHtml = currentContentHtml;
    dom.textContent = `[${currentCount}]`;
    dom.title = currentContentHtml || `Footnote ${currentLabel}`;

    // ---- hover popover ----
    let popoverEl: HTMLDivElement | null = null;

    const showPopover = () => {
      if (popoverEl || !currentContentHtml) return;
      popoverEl = document.createElement('div');
      popoverEl.className = 'footnote-popover';
      popoverEl.textContent = currentContentHtml;

      const editor = dom.closest('.milkdown');
      if (editor) {
        editor.appendChild(popoverEl);
        const rect = dom.getBoundingClientRect();
        const editorRect = editor.getBoundingClientRect();
        popoverEl.style.left = `${rect.left - editorRect.left}px`;
        popoverEl.style.top = `${rect.bottom - editorRect.top + 4}px`;
      }
    };

    const hidePopover = () => {
      if (popoverEl) {
        popoverEl.remove();
        popoverEl = null;
      }
    };

    dom.addEventListener('mouseenter', showPopover);
    dom.addEventListener('mouseleave', hidePopover);
    // ---- end popover ----

    return {
      dom,
      update: (updatedNode) => {
        const changed =
          updatedNode.attrs.label !== currentLabel ||
          updatedNode.attrs.count !== currentCount ||
          updatedNode.attrs.contentHtml !== currentContentHtml;
        if (changed) {
          currentLabel = updatedNode.attrs.label;
          currentCount = updatedNode.attrs.count;
          currentContentHtml = updatedNode.attrs.contentHtml;
          dom.dataset.label = currentLabel;
          dom.dataset.count = String(currentCount);
          dom.dataset.contentHtml = currentContentHtml;
          dom.textContent = `[${currentCount}]`;
          dom.title = currentContentHtml || `Footnote ${currentLabel}`;
        }
        return true;
      },
      destroy: () => {
        hidePopover();
        dom.remove();
      },
    };
  };
});

const footnoteDefView = $view(footnoteDefSchema, (): NodeViewConstructor => {
  return (node) => {
    let currentLabel = node.attrs.label;
    let currentContentHtml = node.attrs.contentHtml;

    const dom = document.createElement('li');
    dom.className = 'footnote-definition';
    dom.dataset.type = FN_DEF_ID;
    dom.dataset.label = currentLabel;
    dom.dataset.contentHtml = currentContentHtml;
    dom.textContent = currentContentHtml;

    return {
      dom,
      update: (updatedNode) => {
        const changed =
          updatedNode.attrs.label !== currentLabel ||
          updatedNode.attrs.contentHtml !== currentContentHtml;
        if (changed) {
          currentLabel = updatedNode.attrs.label;
          currentContentHtml = updatedNode.attrs.contentHtml;
          dom.dataset.label = currentLabel;
          dom.dataset.contentHtml = currentContentHtml;
          dom.textContent = currentContentHtml;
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
