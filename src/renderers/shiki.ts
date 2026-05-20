/**
 * KNOT lazy-loaded Shiki code highlighting renderer.
 *
 * Provides:
 *  - `ensureLang(lang)` — lazy-load a Shiki grammar (cached); returns highlighter
 *  - `renderCodeInto(target, code, lang, theme)` — render highlighted HTML
 *    into a DOM element
 *  - `shikiPlugin` — Milkdown prose plugin that replaces code_block nodes
 *    with dual-theme (light + dark) highlighted output toggled via CSS
 */

import { $prose } from '@milkdown/utils';
import { Plugin, PluginKey } from '@milkdown/prose/state';
import { Decoration, DecorationSet } from '@milkdown/prose/view';
import type { Highlighter } from 'shiki';

// ---------------------------------------------------------------------------
//  Lazy Shiki loader
// ---------------------------------------------------------------------------

let highlighterPromise: Promise<Highlighter> | null = null;
const loadedLangs = new Set<string>();

/** Built-in Shiki languages that need no explicit load. */
const BUILTIN_LANGS = new Set([
  'plaintext',
  'text',
  'txt',
  'none',
  'ansi',
  'asciidoc',
]);

function loadHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = import('shiki').then((shiki) =>
      shiki.createHighlighter({
        themes: ['github-light', 'github-dark'],
        langs: [],
      }),
    );
  }
  return highlighterPromise;
}

/**
 * Ensure a Shiki grammar is loaded for the given `lang`.
 * Built-in languages (plaintext, text, …) are skipped.
 * Returns the highlighter instance for convenience.
 */
export async function ensureLang(lang: string): Promise<Highlighter> {
  if (!loadedLangs.has(lang) && !BUILTIN_LANGS.has(lang)) {
    const highlighter = await loadHighlighter();
    await highlighter.loadLanguage(lang as never);
    loadedLangs.add(lang);
  }
  return loadHighlighter();
}

/**
 * Render highlighted `code` into `target.innerHTML`.
 * Falls back to `plaintext` if the language grammar fails to load.
 *
 * @param target - DOM element to receive the highlighted HTML
 * @param code   - source code string
 * @param lang   - language identifier (e.g. "typescript", "rust")
 * @param theme  - "light" or "dark"
 */
export async function renderCodeInto(
  target: HTMLElement,
  code: string,
  lang: string,
  theme: 'light' | 'dark' = 'light',
): Promise<void> {
  try {
    const highlighter = await ensureLang(lang);
    const themeName = theme === 'dark' ? 'github-dark' : 'github-light';
    target.innerHTML = highlighter.codeToHtml(code, {
      lang,
      theme: themeName,
    });
  } catch {
    // Fall back to plaintext if the grammar failed to load
    const highlighter = await loadHighlighter();
    target.innerHTML = highlighter.codeToHtml(code, {
      lang: 'plaintext',
      theme: 'github-light',
    });
  }
}

// ---------------------------------------------------------------------------
//  Highlight cache (avoid re-highlighting identical code across transactions)
// ---------------------------------------------------------------------------

const highlightCache = new Map<string, string>();

function cacheKey(code: string, lang: string, theme: string): string {
  return `${lang}:${theme}:${code}`;
}

/**
 * Render code into `target`, using the highlight cache if available.
 * When the cache misses, triggers an async Shiki render and populates
 * the cache on completion.
 */
function renderCachedOrAsync(
  target: HTMLElement,
  code: string,
  lang: string,
  theme: 'light' | 'dark',
): void {
  const key = cacheKey(code, lang, theme);
  const cached = highlightCache.get(key);
  if (cached) {
    target.innerHTML = cached;
    return;
  }
  void renderCodeInto(target, code, lang, theme).then(() => {
    if (!highlightCache.has(key)) {
      highlightCache.set(key, target.innerHTML);
    }
  });
}

// ---------------------------------------------------------------------------
//  Milkdown prose plugin — replace code_block with Shiki widgets
// ---------------------------------------------------------------------------

const SHIKI_KEY = new PluginKey('knot-shiki');

/**
 * Milkdown plugin that detects `code_block` nodes (excluding mermaid)
 * and replaces the default rendering with a pair of highlighted `<pre>`
 * elements for light and dark themes, toggled via CSS.
 */
export const shikiPlugin = $prose(() => {
  return new Plugin({
    key: SHIKI_KEY,
    props: {
      decorations(state) {
        const decos: Decoration[] = [];
        state.doc.descendants((node, pos) => {
          if (node.type.name !== 'code_block') return;

          const lang = (node.attrs.language as string) || 'plaintext';
          // Skip mermaid — handled by its own plugin
          if (lang.startsWith('mermaid')) return;

          const code = node.textContent || '';

          // Create the dual-theme Shiki widget
          const wrapper = document.createElement('div');
          wrapper.className = 'shiki-wrapper';

          const lightPre = document.createElement('pre');
          lightPre.className = 'shiki light';

          const darkPre = document.createElement('pre');
          darkPre.className = 'shiki dark';

          wrapper.appendChild(lightPre);
          wrapper.appendChild(darkPre);

          // Populate from cache or async Shiki render
          renderCachedOrAsync(lightPre, code, lang, 'light');
          renderCachedOrAsync(darkPre, code, lang, 'dark');

          // Insert the widget before the code_block node.
          // `side: -1` ensures our widget renders before the default <pre>.
          decos.push(
            Decoration.widget(pos, wrapper, { side: -1 }),
          );
        });
        return DecorationSet.create(state.doc, decos);
      },
    },
  });
});
