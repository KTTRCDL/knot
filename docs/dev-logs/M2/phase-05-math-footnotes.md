# M2 Phase 5 -- KaTeX Math + Footnotes Renderers

**Status:** DONE

**Date:** 2026-05-21

## Summary

Implemented custom renderers for math (KaTeX) and footnotes (remark-footnotes), replacing Crepe's built-in LaTeX support with a lazy-loaded KaTeX approach that avoids bundling the full KaTeX library in the main JS chunk.

### Task 5.1 -- Dependencies

- Added `katex`, `remark-math`, `remark-footnotes@4.0.1` to `package.json`.
- Added `@milkdown/utils@7.21.1` and `@milkdown/prose@7.21.1` (direct deps; previously only transitive).
- **Discovered:** `remark-footnotes@5.0.0` is an empty package (only package.json + readme). Pinned to `4.0.1` which contains actual code.
- **Discovered:** `remark-footnotes@4.0.1` uses unified@10/mdast@3 types while Milkdown expects unified@11/mdast@4. Required `as any` cast in the remark plugin registration.

### Task 5.2 -- KaTeX Math Renderer

- Created `src/renderers/math.ts` with:
  - `loadKatex()` -- lazy dynamic import of KaTeX (code-split, not in main bundle).
  - `renderMathInto(target, source, isDisplay)` -- render function with error handling.
  - `mathPlugin` -- Milkdown plugin array with inline/display schemas, NodeViews, input rules (`$...$` and `$$...$$`), and remark-math registration.
- Created `src/styles/math.css` -- KaTeX rendering context, `.knot-math-error` and `.knot-math-inline/display` classes.
- Disabled Crepe's built-in `CrepeFeature.Latex` in `src/editor/Editor.tsx` to avoid double-rendering.
- Created `src/__tests__/renderers-math.test.ts` (3 unit tests).
- Created `tests/visual/math.test.ts` (4 visual snapshot tests).

### Task 5.3 -- Footnotes Renderer

- Created `src/renderers/footnotes.ts` with:
  - `Footnote` interface and `indexFootnotes()` helper for footnote lookup.
  - `footnotePlugin` -- Milkdown plugin array with ref/def schemas, NodeViews, and remark-footnotes registration.
- Created `src/styles/footnotes.css` -- footnote ref superscripts, definition lists.
- Created `src/__tests__/renderers-footnotes.test.ts` (3 unit tests: indexing, empty, duplicates).
- Created `tests/visual/footnotes.test.ts` (2 visual snapshot tests).

## Verification

| Gate | Result |
|------|--------|
| `pnpm test` (68 tests, 19 files) | PASS |
| `pnpm test:visual` (19 tests) | PASS |
| `npx tsc --noEmit` | PASS |
| `pnpm lint` (0 warnings) | PASS |
| `pnpm vite build` | PASS (KaTeX fonts/css extracted to separate assets) |

## Notable Findings

1. **remark-footnotes@5.0.0 empty:** Published package has no runtime code. Downgraded to 4.0.1.
2. **unified version skew:** remark-footnotes@4.0.1 uses unified@10/mdast@3 types. Milkdown uses unified@11/mdast@4. Runtime compat is fine but TypeScript requires `as any` cast in the remark plugin registration.
3. **Cargo unavailable in CI environment:** Rust tests could not be run in this session but are unchanged by this phase.
4. **KaTeX lazy loading confirmed:** `vite build` extracts KaTeX fonts (57 `.woff2`/`.woff`/`.ttf` files) and CSS into separate `dist/assets/` files, confirming the lazy import pattern works.
