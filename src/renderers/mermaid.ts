/**
 * KNOT lazy-loaded Mermaid diagram renderer.
 *
 * Provides:
 *  - `renderMermaidInto()` — render a Mermaid diagram source into a target HTMLElement
 *  - `resetMermaidForThemeChange()` — clear cached module + SVGs (call on theme switch)
 *  - `mermaidPlugin` — Milkdown prose plugin that renders fenced code blocks
 *                       with info "mermaid" via widget decorations
 */

import { $prose } from '@milkdown/utils';
import { Plugin, PluginKey } from '@milkdown/prose/state';
import { Decoration, DecorationSet } from '@milkdown/prose/view';

// ---------------------------------------------------------------------------
//  Lazy Mermaid loader + SVG cache
// ---------------------------------------------------------------------------

let mermaidLoaded: Promise<typeof import('mermaid').default> | null = null;
const svgCache = new Map<string, string>();

function loadMermaid(): Promise<typeof import('mermaid').default> {
  if (!mermaidLoaded) {
    mermaidLoaded = import('mermaid').then((m) => {
      m.default.initialize({
        startOnLoad: false,
        theme:
          document.documentElement.getAttribute('data-theme') === 'dark'
            ? 'dark'
            : 'default',
        fontFamily:
          getComputedStyle(document.documentElement)
            .getPropertyValue('--knot-font-ui')
            .trim() || 'sans-serif',
      });
      return m.default;
    });
  }
  return mermaidLoaded;
}

/**
 * Render a Mermaid diagram `src` into the DOM element `target`.
 * Results are SVG-cached: re-rendering the same source is instant.
 */
export async function renderMermaidInto(
  target: HTMLElement,
  src: string,
): Promise<void> {
  const cached = svgCache.get(src);
  if (cached) {
    target.innerHTML = cached;
    return;
  }
  const mermaid = await loadMermaid();
  try {
    const { svg } = await mermaid.render(`mermaid-${src}`, src);
    svgCache.set(src, svg);
    target.innerHTML = svg;
  } catch (e) {
    target.innerHTML = '';
    const err = document.createElement('div');
    err.className = 'knot-mermaid-error';
    const message = e instanceof Error ? e.message : String(e);
    err.textContent = `Diagram error: ${message}`;
    target.appendChild(err);
  }
}

/**
 * Reset the mermaid module cache. Call on theme change so the next
 * render re-initialises Mermaid with the current theme.
 */
export function resetMermaidForThemeChange(): void {
  mermaidLoaded = null;
  svgCache.clear();
}

// ---------------------------------------------------------------------------
//  Milkdown prose plugin — widget decorations for mermaid code blocks
// ---------------------------------------------------------------------------

const MERMAID_KEY = new PluginKey('knot-mermaid');

/**
 * Milkdown plugin that detects fenced code blocks with info string "mermaid"
 * and adds a rendered diagram widget below the code block via decoration.
 *
 * Does NOT touch the default fence rendering — it only adds the widget
 * decoration, leaving the original code block DOM unchanged.
 */
export const mermaidPlugin = $prose(() => {
  return new Plugin({
    key: MERMAID_KEY,
    props: {
      decorations(state) {
        const decos: Decoration[] = [];
        state.doc.descendants((node, pos) => {
          if (
            node.type.name === 'code_block' &&
            (node.attrs.language || '').startsWith('mermaid')
          ) {
            const wrapper = document.createElement('div');
            wrapper.className = 'mermaid-rendered';
            // renderMermaidInto will fill the wrapper asynchronously.
            // The svgCache ensures subsequent re-renders are instant.
            void renderMermaidInto(wrapper, node.textContent || '');
            decos.push(
              Decoration.widget(pos + node.nodeSize, wrapper, {
                key: `knot-mermaid-${pos}`,
              }),
            );
          }
        });
        return DecorationSet.create(state.doc, decos);
      },
    },
  });
});
