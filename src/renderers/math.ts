/**
 * KNOT lazy-loaded KaTeX math renderer.
 *
 * Provides:
 *  - `loadKatex()` — dynamic import of KaTeX + CSS (one-shot, cached)
 *  - `renderMathInto()` — render LaTeX source into a target HTMLElement
 *  - `mathPlugin` — Milkdown plugin array for inline ($...$) and display ($$...$$) math
 */

import { $node, $view, $inputRule } from '@milkdown/utils';
import { InputRule } from '@milkdown/prose/inputrules';
import type { Node } from '@milkdown/prose/model';
import type { NodeViewConstructor } from '@milkdown/prose/view';
import type { Ctx, MilkdownPlugin } from '@milkdown/ctx';
import { remarkPluginsCtx } from '@milkdown/core';
import remarkMath from 'remark-math';

// ---------------------------------------------------------------------------
//  Lazy KaTeX loader
// ---------------------------------------------------------------------------

let katexLoaded: Promise<typeof import('katex')> | null = null;

function loadKatex(): Promise<typeof import('katex')> {
  if (!katexLoaded) {
    katexLoaded = (async () => {
      const [, katex] = await Promise.all([
        import('katex/dist/katex.min.css'),
        import('katex'),
      ]);
      return katex;
    })();
  }
  return katexLoaded;
}

// ---------------------------------------------------------------------------
//  Render helper
// ---------------------------------------------------------------------------

/**
 * Render LaTeX `src` into the DOM element `target`.
 *
 * @param target - the HTMLElement that will host the rendered formula
 * @param src    - raw LaTeX source string
 * @param displayMode - true for display math ($$…$$), false for inline
 */
export async function renderMathInto(
  target: HTMLElement,
  src: string,
  displayMode = false,
): Promise<void> {
  const katex = await loadKatex();
  try {
    katex.default.render(src, target, {
      displayMode,
      throwOnError: false,
      strict: 'warn',
      errorColor: 'var(--crepe-color-error)',
    });
  } catch {
    target.innerHTML = '';
    const err = document.createElement('span');
    err.className = 'knot-math-error';
    err.title = 'Math render failed';
    err.textContent = '⚠︎';
    target.appendChild(err);
  }
}

// ---------------------------------------------------------------------------
//  Milkdown plugin
// ---------------------------------------------------------------------------

// Node type identifiers
const MATH_INLINE_ID = 'knot_math_inline';
const MATH_DISPLAY_ID = 'knot_math_display';

// ===== Node schemas =====

export const mathInlineSchema = $node(MATH_INLINE_ID, () => ({
  group: 'inline',
  inline: true,
  draggable: false,
  atom: true,
  attrs: {
    value: { default: '' },
  },
  parseDOM: [
    {
      tag: `span[data-type="${MATH_INLINE_ID}"]`,
      getAttrs: (dom) => ({
        value: (dom as HTMLElement).dataset.value ?? '',
      }),
    },
  ],
  toDOM: (node) => {
    const dom = document.createElement('span');
    dom.dataset.type = MATH_INLINE_ID;
    dom.dataset.value = (node as Node).attrs.value;
    dom.textContent = (node as Node).attrs.value;
    return dom;
  },
  parseMarkdown: {
    match: (node) => node.type === 'inlineMath',
    runner: (state, node, type) => {
      state.addNode(type, { value: (node as { value?: string }).value ?? '' });
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === MATH_INLINE_ID,
    runner: (state, node) => {
      state.addNode('inlineMath', undefined, (node as Node).attrs.value);
    },
  },
}));

export const mathDisplaySchema = $node(MATH_DISPLAY_ID, () => ({
  group: 'block',
  draggable: false,
  atom: true,
  attrs: {
    value: { default: '' },
  },
  parseDOM: [
    {
      tag: `div[data-type="${MATH_DISPLAY_ID}"]`,
      getAttrs: (dom) => ({
        value: (dom as HTMLElement).dataset.value ?? '',
      }),
    },
  ],
  toDOM: (node) => {
    const dom = document.createElement('div');
    dom.dataset.type = MATH_DISPLAY_ID;
    dom.dataset.value = (node as Node).attrs.value;
    dom.textContent = (node as Node).attrs.value;
    return dom;
  },
  parseMarkdown: {
    match: (node) => node.type === 'math',
    runner: (state, node, type) => {
      state.addNode(type, { value: (node as { value?: string }).value ?? '' });
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === MATH_DISPLAY_ID,
    runner: (state, node) => {
      state.addNode('math', undefined, (node as Node).attrs.value);
    },
  },
}));

// ===== Remark plugin: wire remark-math =====

const remarkMathPlugin: MilkdownPlugin = (ctx: Ctx) => {
  return () => {
    ctx.update(remarkPluginsCtx, (prev) => [
      ...prev,
      { plugin: remarkMath, options: {} },
    ]);
  };
};

// ===== NodeViews (lazy KaTeX) =====

const mathInlineView = $view(mathInlineSchema, (): NodeViewConstructor => {
  return (node) => {
    const dom = document.createElement('span');
    dom.className = 'knot-math-inline';
    dom.dataset.type = MATH_INLINE_ID;
    dom.dataset.value = node.attrs.value;

    let currentSrc = node.attrs.value;
    renderMathInto(dom, currentSrc, false);

    return {
      dom,
      update: (updatedNode) => {
        if (updatedNode.attrs.value !== currentSrc) {
          currentSrc = updatedNode.attrs.value;
          dom.dataset.value = currentSrc;
          renderMathInto(dom, currentSrc, false);
        }
        return true;
      },
      destroy: () => {
        dom.remove();
      },
    };
  };
});

const mathDisplayView = $view(mathDisplaySchema, (): NodeViewConstructor => {
  return (node) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'knot-math-display';

    const dom = document.createElement('div');
    dom.className = 'knot-math-display-content';
    dom.dataset.type = MATH_DISPLAY_ID;
    dom.dataset.value = node.attrs.value;
    wrapper.appendChild(dom);

    let currentSrc = node.attrs.value;
    renderMathInto(dom, currentSrc, true);

    return {
      dom: wrapper,
      update: (updatedNode) => {
        if (updatedNode.attrs.value !== currentSrc) {
          currentSrc = updatedNode.attrs.value;
          dom.dataset.value = currentSrc;
          renderMathInto(dom, currentSrc, true);
        }
        return true;
      },
      destroy: () => {
        wrapper.remove();
      },
    };
  };
});

// ===== Input rules =====

const inlineMathInputRule = $inputRule((ctx: Ctx) => {
  const type = mathInlineSchema.type(ctx);
  return new InputRule(/(?:\$)([^$]+)(?:\$)$/, (state, match, start, end) => {
    const [, content] = match;
    if (!content) return null;
    const { tr } = state;
    tr.replaceWith(start, end, type.create({ value: content }));
    return tr;
  });
});

const displayMathInputRule = $inputRule((ctx: Ctx) => {
  const type = mathDisplaySchema.type(ctx);
  return new InputRule(/^\$\$[\s\n]$/, (state, _match, start, end) => {
    const { tr } = state;
    tr.replaceWith(start, end, type.create({ value: '' }));
    return tr;
  });
});

// ===== Composed plugin array =====

/**
 * Milkdown plugin array enabling KaTeX inline ($...$) and display ($$...$$) math.
 *
 * Usage: `editor.use(mathPlugin)` or spread into `Crepe` config.
 */
export const mathPlugin: MilkdownPlugin[] = [
  remarkMathPlugin,
  mathInlineSchema,
  mathDisplaySchema,
  mathInlineView,
  mathDisplayView,
  inlineMathInputRule,
  displayMathInputRule,
];
