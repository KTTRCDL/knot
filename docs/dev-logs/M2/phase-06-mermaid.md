# M2 Phase 6 -- Mermaid Diagrams Renderer

**Status:** DONE

**Date:** 2026-05-21

## Summary

Implemented Mermaid diagram rendering for fenced code blocks with language "mermaid", following the same lazy-loaded renderer pattern as Phase 5 (KaTeX). Mermaid is dynamically imported and code-split into a separate chunk, avoiding bundle bloat for users who don't use diagrams.

### Task 6.1 -- Dependencies

- Added `mermaid@11.15.0` to `package.json` (105 new packages).

### Task 6.2 -- Mermaid Renderer

- Created `src/renderers/mermaid.ts` with:
  - `hashSource()` -- deterministic hash for SVG caching.
  - `loadMermaid()` -- lazy dynamic import of mermaid (code-split, separate chunk).
  - `renderMermaidInto(target, src)` -- render function with SVG cache and error handling.
  - `resetMermaidForThemeChange()` -- clears SVG cache and forces mermaid re-initialization with the current theme.
  - `mermaidPlugin` -- Milkdown prose plugin using `$prose` + ProseMirror `Decoration.widget` to render diagram SVGs below fenced code blocks with `mermaid` info string.
- Modified `src/editor/Editor.tsx` -- added `.use(mermaidPlugin)` alongside existing math/footnote plugins.
- Modified `src/state/theme.ts` -- calls `resetMermaidForThemeChange()` inside the `setMode` rAF block, after the window background sync.
- Created `src/styles/mermaid.css` -- `.mermaid-rendered` container, SVG max-width, `.knot-mermaid-error` with `--crepe-color-error`.
- Modified `src/main.tsx` -- imported `mermaid.css`.
- Created `src/__tests__/renderers-mermaid.test.ts` (5 unit tests):
  - Render valid source produces SVG.
  - Same source cached (no re-render).
  - Different sources each render.
  - Error path produces `.knot-mermaid-error`.
  - `resetMermaidForThemeChange` clears cache.
- Created `tests/visual/mermaid.test.ts` (2 visual snapshot tests: light + dark).

## Verification

| Gate | Result |
|------|--------|
| `pnpm test` (75 tests, 21 files) | PASS |
| `pnpm test:visual` (21 tests) | PASS |
| `pnpm typecheck` | PASS |
| `pnpm lint` (0 warnings) | PASS |
| `pnpm vite build` | PASS (mermaid in separate chunk: `mermaid.core-*.js`, 581 kB) |

## Notable Findings

1. **`$view` does not accept string node type name:** The Milkdown `$view` utility requires a `$Node`/`$Mark` object, not a string. Attempting `$view('fence', factory)` causes a TypeScript error. Used `$prose` with `Decoration.widget` instead, which is cleaner -- it adds widget decorations alongside existing code block rendering without overriding the default NodeView.

2. **Code block node type is `code_block` (not `fence`):** Milkdown's commonmark preset registers the fenced code block node as `code_block` (with underscore). The ProseMirror `node.type.name` check uses `'code_block'`.

3. **Mermaid lazy loading confirmed:** `vite build` produces a separate `mermaid.core-*.js` chunk (581 kB) alongside diagram-specific chunks (`flowDiagram`, `sequenceDiagram`, `ganttDiagram`, etc.), confirming the dynamic import pattern works correctly.

4. **Widget decorations are recreated on each transaction:** ProseMirror's `Decoration.widget` DOM elements are re-created on every state change. The `svgCache` handles this -- cached SVGs are restored synchronously (via `innerHTML`), so the diagram stays visible without flicker.

5. **Mermaid module is large:** At 581 kB gzipped (135 kB), the mermaid chunk is the largest dependency. This is acceptable for a desktop app where the library is lazy-loaded only when the user writes a mermaid diagram.
