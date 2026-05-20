# M2 Phase 7 -- Shiki Code Highlighting Renderer

**Status:** DONE

**Date:** 2026-05-21

## Summary

Replaced Crepe's default code-block rendering with Shiki syntax highlighting. Each code block produces two `<pre>` elements (light + dark theme) with Shiki-highlighted HTML, toggled via CSS for instant theme switches (no JS re-render).

### Task 7.1 -- Dependencies

- Added `shiki@4.1.0` to `package.json`.

### Task 7.2 -- Shiki Renderer

- Created `src/renderers/shiki.ts` with:
  - `loadHighlighter()` -- lazy dynamic import of `shiki` (code-split into separate chunk + per-language grammar chunks).
  - `ensureLang(lang)` -- loads a Shiki grammar on demand; caches loaded languages; skips built-in languages (plaintext, text, etc.).
  - `renderCodeInto(target, code, lang, theme)` -- render highlighted HTML into a DOM element; falls back to plaintext on language load failure.
  - `highlightCache` (Map) -- avoids re-highlighting identical code across ProseMirror transactions.
  - `shikiPlugin` -- Milkdown `$prose` plugin using ProseMirror `Decoration.widget` to render dual-theme highlighted `<pre>` elements before each code_block node. Skips mermaid code blocks (handled by its own plugin). Default `<pre>` is hidden by CSS adjacent-sibling selector.

- Created `src/styles/code.css` with:
  - `.shiki-wrapper` container styling.
  - `.milkdown .shiki-wrapper + pre { display: none; }` to hide the default Crepe code block rendering.
  - `.milkdown pre.shiki` styling with `--crepe-color-surface` background, border, border-radius, padding, mono font stack.
  - CSS theme toggle: `:root[data-theme="dark"] .shiki.light { display: none; }` and `:root:not([data-theme="dark"]) .shiki.dark { display: none; }`.

- Modified `src/editor/Editor.tsx` -- added `.use(shikiPlugin)` alongside existing renderers.

- Modified `src/main.tsx` -- imported `code.css`.

- Created `src/__tests__/renderers-shiki.test.ts` (8 unit tests):
  - `ensureLang` loads a language grammar on first call.
  - `ensureLang` does not load the same language twice.
  - `ensureLang` skips internal languages (plaintext).
  - `ensureLang` does not throw for unknown languages.
  - `renderCodeInto` produces highlighted HTML with spans for light theme.
  - `renderCodeInto` uses github-dark theme for dark mode.
  - `renderCodeInto` falls back to plaintext for unknown language (doesn't throw).
  - Light vs dark theme produces different output.

- Created `tests/visual/code.test.ts` (4 visual snapshot tests):
  - TypeScript highlighted code in light mode.
  - TypeScript highlighted code in dark mode.
  - Plain code block in light mode.
  - Plain code block in dark mode.

## Verification

| Gate | Result |
|------|--------|
| `pnpm test` (87 tests, 23 files) | PASS |
| `pnpm test:visual` (25 tests) | PASS |
| `pnpm typecheck` | PASS |
| `pnpm lint` (0 warnings) | PASS |
| `pnpm vite build` | PASS (Shiki code-split: per-language chunks in `dist/assets/`, WASM engine in `wasm-*.js`) |

## Notable Findings

1. **Shiki v4 API differs from v1:** Shiki v4 uses `createHighlighter` with no `engine` option (defaults to Oniguruma WASM engine). The `loadLanguage` method accepts language identifiers as strings. `codeToHtml` returns full `<pre class="shiki"><code>...</code></pre>` markup.

2. **Code-splitting confirmed:** Vite build produces per-language grammar chunks (e.g., `typescript-*.js`, `rust-*.js`, `javascript-*.js`) alongside the main Shiki WASM engine chunk, confirming the dynamic import pattern works correctly.

3. **Widget decoration approach:** Unlike math (custom nodes) and footnotes (custom nodes), the Shiki plugin uses a ProseMirror `$prose` plugin with `Decoration.widget` to insert highlighted content before each code_block node, similar to Mermaid's approach. The default `<pre>` is hidden via CSS (`.shiki-wrapper + pre { display: none }`) since `Decoration.replace` is not available in this ProseMirror version.

4. **No mermaid conflict:** The plugin skips code blocks with `language.startsWith('mermaid')`, and the CSS only hides `<pre>` elements that follow `.shiki-wrapper`, preserving mermaid's text code block visibility.
