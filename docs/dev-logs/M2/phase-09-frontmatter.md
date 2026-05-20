# Phase 9 — YAML Frontmatter Renderer

**Completed:** 2026-05-21

## What was built

1. **`src/renderers/frontmatter.ts`** — Milkdown plugin array (`frontmatterPlugin`) with:
   - `parseFrontmatter()` utility using `js-yaml` to parse raw YAML into structured fields
   - Remark plugin wiring `remark-frontmatter` with `['yaml']` options
   - Node schema (`knot_frontmatter`) with markdown parse/serialize round-trip
   - NodeView that renders two states:
     - **Collapsed** (default): pill showing field count (e.g. "3 fields")
     - **Expanded**: key/value table with `.frontmatter-key` / `.frontmatter-value` rows; error row for invalid YAML

2. **`src/styles/frontmatter.css`** — styling for the frontmatter block using Crepe CSS variables (surface colors, outline, primary, error), with hover transition and expanded-state padding

3. **Editor wiring** — `frontmatterPlugin` added to Editor.tsx's `addFeature` callback; CSS imported in `main.tsx`

4. **Tests:**
   - 7 unit tests in `src/__tests__/renderers-frontmatter.test.ts` (valid YAML parsing, invalid YAML, empty string, null values, numeric values, plugin array structure)
   - 4 visual snapshots in `tests/visual/frontmatter.test.ts` (collapsed + expanded x light + dark)

## Deviations from plan

- **remark-frontmatter options:** The `@5` version requires explicit `['yaml']` options (unlike the simpler `{}` shown in the plan). Fixed by passing `['yaml']` in the remark plugin configuration.
- **Empty YAML normalization:** `yaml.load('')` returns `undefined`, not `null`. The `parseFrontmatter` function normalizes this to `null` for consistent return values.
- **Date auto-parsing:** YAML auto-parses ISO date strings (`2026-05-21`) as `Date` objects. Test values adjusted to avoid date-parsing ambiguity.

## Verification

- `pnpm test` — 109 tests pass (29 files)
- `pnpm test:visual` — 33 tests pass (10 files)
- `pnpm typecheck` — clean
- `pnpm lint` — 0 warnings

## Files changed

| File | Action |
|---|---|
| `src/renderers/frontmatter.ts` | **CREATE** |
| `src/styles/frontmatter.css` | **CREATE** |
| `src/__tests__/renderers-frontmatter.test.ts` | **CREATE** |
| `tests/visual/frontmatter.test.ts` | **CREATE** |
| `tests/visual/__snapshots__/frontmatter.test.ts.snap` | **CREATE** |
| `src/editor/Editor.tsx` | **MODIFY** (wire plugin) |
| `src/main.tsx` | **MODIFY** (import CSS) |
