# Typora-parity checklist (v0.1.0)

This is a manual sanity check run before each release. The bar: a user moving from Typora can compose a typical doc in KNOT without consulting docs, and each rendered surface looks "comparable to or better than" Typora's equivalent.

## Composition test (SC1)

Open KNOT and Typora side by side. In a fresh empty doc, compose:

```
# A heading

A paragraph with **bold**, *italic*, ~~strikethrough~~, and `inline code`.

- bullet one
- bullet two
  - nested

1. ordered
2. ordered

> A blockquote.

| Col A | Col B |
|-------|-------|
| 1     | 2     |
| 3     | 4     |

```ts
const x: number = 1;
```

$E = mc^2$

$$
\int_0^1 x dx = \frac{1}{2}
$$

- [ ] task undone
- [x] task done

A footnote reference[^1].

[^1]: A footnote.

```mermaid
flowchart LR
  A --> B
```

---
title: My Doc
---
```

**Pass criteria:** every element renders correctly in KNOT without surprises. No user-visible regressions vs M1's surface. Element-by-element, KNOT's rendering is at least as polished as Typora's.

## Renderer parity per-element (SC3)

For each of the 7 renderers, take a screenshot side by side with Typora rendering the same source. Look for:

- **Math:** rendering quality, baseline alignment, font weight, error UX
- **Mermaid:** diagram clarity, theme integration, edge rendering
- **Code (Shiki):** syntax accuracy, theme integration, line-spacing
- **Tables:** border style, cell padding, resize handle ergonomics
- **Task lists:** checkbox style, interaction smoothness, completed-style
- **Footnotes:** marker style, popover ergonomics, definition layout
- **Frontmatter:** collapse/expand UX (Typora doesn't have a UI for this -- automatic win if our UX feels sensible)

**Pass criteria:** for each renderer, KNOT is "comparable to or better than" Typora. Items that clearly lag are filed as carry-forward TODOs for M3.

## Reporter

Whoever runs the parity check writes the result into the Phase 11 dev-log report (`docs/dev-logs/M2/phase-11-release-hardening.md`), including any items that fell short and how they're being handled.
