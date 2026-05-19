# KNOT M2 — Renderers, Polish & MCP-Ready Architecture

**Date:** 2026-05-20
**Status:** Design baseline (approved)
**Milestone:** M2
**Target release:** v0.1.0
**Related docs:**
- Product design baseline: [`2026-05-19-knot-design.md`](./2026-05-19-knot-design.md)
- M1 plan (shipped as v0.0.1): [`../plans/2026-05-19-knot-m1-foundation.md`](../plans/2026-05-19-knot-m1-foundation.md)
- Engineering log: [`../../dev-logs/HANDOFF.md`](../../dev-logs/HANDOFF.md)
- Spike 01 (Crepe theme binding): [`../../dev-logs/M2/spike-01-theme-binding.md`](../../dev-logs/M2/spike-01-theme-binding.md)

---

## 1. Context

M1 (Foundation) shipped 2026-05-19 as v0.0.1 — Milkdown Crepe WYSIWYG editor, native macOS menu, file open/save (atomic), built-in light/dark/system theme stub, error dialogs via `safeAction`. 33 commits, 32 tests, 5 MB DMG.

User feedback on v0.0.1 surfaced four UX deficiencies and two project-level principles:

**v0.0.1 deficiencies:**
1. macOS title bar stays dark regardless of theme selection
2. When the app theme is Dark, the Crepe editor pane stays light (chrome dark, content light)
3. View → Toggle Light/Dark is a single cycling toggle; user can't see current state
4. Crepe's `+` button (block-handle) and popovers don't feel native to macOS

**Project-level principles (lock-in 2026-05-20):**
- **Typora-parity-first, then exceed.** Every human-facing UX surface should feel familiar to Typora users — match Typora's quality as the minimum bar; exceed via smoothness, convenience, and native macOS feel.
- **MCP support is a first-class long-term goal.** KNOT should be operable by Claude Code and other LLM agents. State and Rust command surfaces should evolve in MCP-friendly directions so the eventual `knot-mcp` binary is a thin wrapper, not a rewrite.

M2 absorbs the v0.0.1 deficiencies as polish work, ships the renderer set originally scoped for M2, lays the MCP-friendly command architecture as a horizontal foundation, AND pulls the drop-in CSS theme system forward from M4 (full Approach C investment level, user-selected 2026-05-20). M2's command-contract foundation benefits every subsequent milestone.

## 2. Goals

| # | Goal | Bar |
|---|------|-----|
| G1 | UX parity with Typora; exceed on native macOS feel | All four v0.0.1 deficiencies fixed; popovers, menus, code, math at Typora-quality minimum; surpass via vibrancy / SF Pro / native shadow / motion |
| G2 | Full 7-renderer set matching Typora | KaTeX (math), Mermaid (diagrams), Shiki (code highlighting), GFM tables with mouse-resize, task lists, footnotes, YAML frontmatter. Heavy renderers lazy-load |
| G3 | MCP-ready architecture | All Rust commands follow a published contract (typed input/output/errors). Existing Phase 3 fs commands refactored. Frontend↔backend boundary documented in `docs/architecture/commands.md` |
| G4 | Drop-in CSS theme system *(pulled forward from M4)* | File watcher on `~/Library/Application Support/knot/themes/`; Themes menu populated dynamically; hot reload on save; `THEMES.md` publishes the stable CSS-var contract |
| G5 | Quality infrastructure | Visual regression for the 4 polish surfaces + theme switch; a11y audit gate; bundle-size CI gate |

## 3. Non-goals

- Source-mode toggle (`Cmd+/`), find/replace, word count, focus mode, typewriter mode → **M3**
- File tree sidebar, outline panel, recent files, auto-save, external-edit watcher → **M4** (M4 is reduced now that drop-in themes move to M2)
- The `knot-mcp` binary itself → **MX** (M2 only prepares the architecture)
- Code signing + notarization → **M5**
- Plugin SDK, Vim/Emacs keybindings, Typst support → **post-v0.x**

## 4. Success criteria (gates for v0.1.0)

| # | Gate | Verification |
|---|------|--------------|
| SC1 | Typora switch test | A user moving from Typora can compose a doc with heading + paragraph + list + code + table + math + diagram without consulting docs |
| SC2 | Theme integrity | Light / dark / system + a user-dropped theme: editor pane, all popovers, code blocks, math renders, diagrams all consistent. No light pixels in dark mode and vice versa |
| SC3 | Renderer parity | Each of the 7 renderers produces output visually comparable to (or better than) Typora's equivalent. Side-by-side review of test docs |
| SC4 | MCP-readiness | Reviewer can read `docs/architecture/commands.md` and trace every Rust command to its frontend caller. Every command has typed input, typed output, typed errors |
| SC5 | Performance | Cold start ≤ 1.5s · theme switch ≤ 50ms perceived · 10k-word doc open ≤ 200ms (per [main spec §8](./2026-05-19-knot-design.md)) |
| SC6 | Bundle | Main chunk ≤ budget; total bundle (incl. lazy chunks) ≤ budget. Exact thresholds set in Phase 11 from current measurements |
| SC7 | Accessibility | VoiceOver navigates menu bar + dialog buttons + heading structure. Keyboard-only operation across the menu + main commands works |
| SC8 | Visual regression | Snapshot tests cover all 4 polish surfaces + light → dark → system theme transitions |

## 5. Architecture overview

```
┌─────────────────────────────────────────────────────────────┐
│  Frontend  (React + Zustand + Crepe)                        │
│                                                             │
│    editor/      Crepe wrapper, mount-once, theme-aware      │
│    state/       Zustand: doc, theme, dirty                  │
│    io/          typed wrappers around Tauri invoke()        │
│    menu/        menu-event dispatcher, mutable state        │
│    themes/      NEW M2: theme discovery, hot reload         │
│    renderers/   NEW M2: math, mermaid, shiki, etc.          │
│    styles/      theme.css + theme-dark.css + popovers.css   │
└─────────────────────────────────────────────────────────────┘
                  ↑↓  typed commands (contract)
┌─────────────────────────────────────────────────────────────┐
│  Backend  (Rust + Tauri 2)                                  │
│                                                             │
│    commands/fs.rs      refactored: tagged error enum        │
│    commands/theme.rs   NEW M2: list, watch, read CSS        │
│    menu.rs             refactored: mutable items            │
│    error.rs            NEW M2: tagged error enum            │
└─────────────────────────────────────────────────────────────┘

  Quality gates in CI:
    visual-regression · a11y · bundle · perf
```

### Design discipline anchors

These apply to every phase:

- **Module independence.** Each renderer in `src/renderers/` is one file, one default export, no cross-renderer imports. Each does one thing.
- **Theme-awareness via CSS variables, not JS branches.** A renderer reads CSS custom properties from `.milkdown`; never branches on `getTheme()` in TS. Themes can be authored without touching renderer code.
- **Command contract.** Every Rust command has `TypedInput → Result<TypedOutput, KnotError>`. Frontend `io/` wrappers expose `Promise<Result<TypedOutput, KnotErrorEnum>>` and never throw — callers pattern-match.
- **Phase 1 is the foundation everything else stands on.** No new commands shipped in later phases unless they conform to the contract.

## 6. Phase structure

Eleven phases, dependency-ordered. Each phase = one implementer subagent + simplify pass + spec compliance review + code quality review, per the per-phase cycle established in M1 (see `CLAUDE.md` and `docs/claude/manager-pattern.md`).

| # | Phase | Sandbox (touched modules) | Key deliverable |
|---|-------|---------------------------|-----------------|
| 1 | MCP-friendly contract + fs refactor | `src-tauri/src/{commands/fs.rs, error.rs}`, `src/io/`, `docs/architecture/commands.md` | Contract doc; tagged error enum (Phase 3 M1 TODO closed); refactored fs commands |
| 2 | Mutable menu state + #4 multi-choice theme menu | `src-tauri/src/menu.rs`, `src/menu/` | Radio-style theme submenu (✓ Light / Dark / System); machinery reusable for Save grey-out + Themes menu |
| 3 | #2 titlebar + #3 editor theme binding (CSS-var override) | `src/styles/{theme.css, theme-dark.css}`, `tauri.conf.json`, `src-tauri/src/menu.rs` | Titlebar follows theme; Crepe popovers + editor pane theme-bound via `:root[data-theme="dark"] .milkdown` |
| 4 | #5 macOS-native popover styling | `src/styles/{theme.css, popovers.css}` (new) | Vibrancy + SF Pro + native shadow + corner radius on all `.milkdown` popovers |
| 5 | KaTeX math + footnotes | `src/renderers/{math.ts, footnotes.ts}` (new) | Inline + display math; footnote-popover UX. KaTeX lazy-loaded |
| 6 | Mermaid diagrams | `src/renderers/mermaid.ts` (new) | Diagram rendering. Mermaid lazy-loaded; SVG cached by source-hash |
| 7 | Shiki code highlighting | `src/renderers/shiki.ts` (new), `src/styles/code.css` (new) | Replace Crepe default; lazy-load grammars per language; palettes integrated with theme |
| 8 | GFM tables w/ mouse-resize + task lists | `src/renderers/{tables.ts, tasks.ts}` (new) | Column-drag handles; interactive checkbox toggling |
| 9 | YAML frontmatter | `src/renderers/frontmatter.ts` (new) | Collapsed YAML block at top of doc; remark-frontmatter wired |
| 10 | Drop-in CSS theme system *(from M4)* | `src-tauri/src/commands/theme.rs` (new), `src/themes/` (new), `docs/THEMES.md` (new), `themes/*.css` (new — example themes) | File watcher on user themes dir; dynamic Themes menu; hot reload; THEMES.md publishes stable CSS-var contract |
| 11 | A11y + bundle CI gate + perf benchmarks | `.github/workflows/ci.yml`, `tests/a11y/` + `tests/perf/` (new) | VoiceOver/keyboard passes; bundle threshold enforced; cold-start + theme-switch + open-10k benchmark gates |

**Cross-cutting through every phase:** the visual-regression test infrastructure is introduced in Phase 2 (the first surface change); each later phase that adds a user-visible surface adds its own snapshots in the same phase, never deferred.

**Two pre-phase mini-spikes** to dispatch as we approach the relevant phase:
- Before Phase 8: verify ProseMirror table-resize hooks exist (risk R4 mitigation)
- Before Phase 10: verify `notify` crate behavior on macOS FSEvents (risk R6 mitigation)

## 7. Data flow & state model

### Key flows

| # | Flow | Path |
|---|------|------|
| 1 | Open file | menu → `io.readFile()` → Rust `read_file` → state.open() → editor remount via React `key` |
| 2 | Type in editor | Crepe → `onChange` → `state.setContent()` → `state.markDirty()` |
| 3 | Save | menu → `io.writeFile()` → Rust `write_file_atomic` → `state.markSaved()` |
| 4 | Theme switch (built-in) | menu → `state.setTheme(id)` → `<html data-theme="X">` → CSS-var cascade → Rust `set_window_background` |
| 5 | User drops `*.css` in themes dir | Rust file-watcher emits `theme-list-changed` → `themes/themesStore.refresh()` → Themes menu rebuilt via mutable-menu-state machinery |
| 6 | User selects custom theme | menu → `io.readThemeCss(id)` → inject as `<style id="user-theme">` → CSS-var cascade |
| 7 | Lazy renderer first use | doc contains e.g. mermaid block → renderer plugin sees node → `import()` mermaid → render to SVG → cache by source hash |

### Zustand state model

| Slice | M1 | M2 additions |
|-------|----|--------------|
| `doc` | `content, path, dirty` | (no change) |
| `theme` | implicit | Explicit: `mode: 'light' \| 'dark' \| 'system'`, `activeThemeId: string`, `availableThemes: Theme[]` (built-in + user) |
| `ui` | — | Stays empty in M2; UI ephemeral state lives in components |

State is flat, serialisable, and MCP-friendly: any future `get_state()` MCP tool returns a clean JSON snapshot.

## 8. Command contract (Phase 1 deliverable)

Every Rust command in M2 conforms to:

```rust
// Rust side
#[derive(Debug, Serialize, Deserialize, JsonSchema)]
pub struct ReadFileInput { pub path: String }

#[derive(Debug, Serialize, Deserialize, JsonSchema)]
pub struct ReadFileOutput { pub content: String }

#[derive(Debug, Serialize, JsonSchema, thiserror::Error)]
#[serde(tag = "kind")]
pub enum KnotError {
    #[error("file not found: {path}")]
    NotFound { path: String },
    #[error("permission denied: {path}")]
    PermissionDenied { path: String },
    #[error("invalid input: {reason}")]
    InvalidInput { reason: String },
    #[error("io error: {reason}")]
    IoError { reason: String },
}

#[tauri::command]
pub async fn read_file(input: ReadFileInput) -> Result<ReadFileOutput, KnotError> { ... }
```

```ts
// Frontend side: src/io/readFile.ts
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
export async function readFile(input: ReadFileInput): Promise<Result<ReadFileOutput, KnotError>>;
// Never throws. Callers pattern-match.
```

**Per-command documentation** lives in `docs/architecture/commands.md`. Format:

```
## read_file
- Input:  { path: String }
- Output: { content: String }
- Errors: NotFound | PermissionDenied | IoError
- Side effects: reads from disk (no writes)
- MCP-readiness: ✅ pure read, safe to expose
```

### Commands shipping in M2 (post-Phase 1 refactor + new)

| Command | Phase | MCP-ready? |
|---------|-------|------------|
| `read_file` | 1 (refactor) | ✅ |
| `write_file_atomic` | 1 (refactor) | ✅ — writing tool; gate behind explicit permission in MCP layer later |
| `file_exists` | 1 (refactor) | ✅ |
| `set_window_background` | 3 (new, for #2) | ✅ |
| `list_themes` | 10 (new) | ✅ |
| `read_theme_css` | 10 (new) | ✅ |
| `watch_themes` *(event emitter, not command)* | 10 (new) | Event — wraps as MCP notification |
| `get_app_info` | 11 (new) | ✅ — useful for introspection |

## 9. Error handling

1. **Rust commands NEVER `panic!` in normal paths.** All conversion errors lift through `From` impls into `KnotError` variants.
2. **Frontend `io/*` NEVER throws.** Returns `Result<T, KnotError>`. Caller must check `result.ok`.
3. **`safeAction` from M1 stays** — wraps user-facing actions (menu handlers) and surfaces errors via Tauri's `dialog.message()`. It now reads `KnotError.kind` for better messaging (e.g., NotFound → "File not found", PermissionDenied → "KNOT doesn't have permission to read this file").
4. **No silent failures.** Every `Result.ok === false` either surfaces to the user (file ops) or is logged with a comment explaining why it's swallow-acceptable (e.g., theme-watcher debounce noise).
5. **Recoverable vs non-recoverable.** Save-failure on a dirty doc = non-recoverable from the app's perspective; user gets a dialog with a "Copy content to clipboard" button so no work is lost.

## 10. Settings persistence

- `localStorage` for theme preference (`mode` + `activeThemeId`) — already in M1, extended for user themes
- User themes dir: `~/Library/Application Support/knot/themes/`. Created on first launch if missing. Seeded with `knot-light.css` + `knot-dark.css` as bundled examples (themselves using only documented CSS vars)

## 11. Testing strategy

| Layer | Tool | Coverage | Failure mode |
|-------|------|----------|--------------|
| Frontend unit | Vitest + RTL *(existing)* | Each new module (renderers, themes, io wrappers, menu store) | CI fails on any red test |
| Backend unit | cargo test *(existing)* | Each new command + tagged error variants | CI fails |
| Visual regression *(NEW)* | Vitest + happy-dom snapshots, Playwright fallback if happy-dom can't render Crepe popovers cleanly | 4 polish surfaces × {light, dark, system, one user-theme example}; snapshots committed | PR fails if pixel-diff exceeds threshold; thresholds tuned per surface |
| A11y audit *(NEW)* | `axe-core` via Vitest + targeted VoiceOver scripts | Menu nav, dialog focus, heading order, popover focus management, color contrast across themes | CI fails on `critical` violations; `serious` warns |
| Performance *(NEW)* | Custom timing harness in `tests/perf/` | Cold start, theme switch, 10k-word doc open | Captures metric on every PR; fails if regression > 20% from baseline |
| Bundle size gate *(NEW)* | Vite build manifest parser | Main chunk + total bundle (incl. lazy chunks) vs. budgets set in Phase 11 | PR fails if either exceeds budget |

**Phase rule:** every phase that adds a user-visible surface must add its visual regression snapshot in the same phase (not deferred). Snapshot infrastructure is introduced in Phase 2.

## 12. Risks & mitigations

| # | Risk | Likelihood | Impact | Mitigation |
|---|------|-----------|--------|------------|
| R1 | Crepe CSS vars don't cover all surfaces in practice | Low (spike confirmed full coverage) | High | Spike already done; fallback = remount on theme change |
| R2 | Mermaid bundle weight balloons total | Medium | Medium | Lazy-load + SVG cache by source hash; consider minimal subset if budget violated |
| R3 | Shiki language grammars balloon | Medium | Medium | Lazy-load per language; cache loaded grammars in-memory |
| R4 | Table mouse-resize needs deep ProseMirror plugin work | Medium | High | Mini-spike before Phase 8 to verify ProseMirror table hooks exist |
| R5 | MCP-friendly refactor reveals hidden coupling in existing fs code | Low | Medium | Phase 1 dedicated; descope existing-fs refactor to follow-up if Phase 1 explodes |
| R6 | `notify` crate has macOS quirks (FSEvents debouncing) | Medium | Medium | Mini-spike before Phase 10; polling fallback if needed |
| R7 | Visual regression infra adds CI time + flakiness | Medium | Low | PR-only runs; threshold-tuned per surface; allow update via `--update-snapshots` flag |
| R8 | THEMES.md contract design becomes a time sink | Medium | High | Time-box to 1 day; iterate post-M2 if needed; document only what we use in M2's example themes |
| R9 | A11y audit reveals structural menu issues | Low | Medium | Address inline in Phase 11; defer structural fixes to M3 if found |
| R10 | Total M2 scope causes quality slip | Medium | High | Per-phase reviews; willingness to descope mid-M2 if a phase exceeds 2× estimate; explicit checkpoint after Phase 4 |

## 13. M4 implications

M4 was originally: file tree sidebar, outline panel, recent files, auto-save, external-edit file watcher, drop-in CSS theme system w/ hot-reload.

| M4 feature | Status after M2 |
|---|---|
| File tree sidebar | ✅ still M4 |
| Outline panel | ✅ still M4 |
| Recent files | ✅ still M4 |
| Auto-save | ✅ still M4 |
| External-edit file watcher | ✅ still M4 (can leverage the `notify`-based watcher infrastructure built in M2) |
| ~~Drop-in CSS theme system w/ hot-reload~~ | ❌ moved to M2 Phase 10 |

M4 still ships 5 substantial features and gains code-reuse from M2's `notify` infrastructure — likely slightly shorter than originally scoped. Slack goes to M3, M5, or buffer.

## 14. Implication for M3 and beyond

M2's command contract foundation means every new command in M3, M4, M5 conforms by default. Each future milestone benefits from cleaner architecture AND moves the project closer to a `knot-mcp` binary that's literally just a thin wrapper around the existing contract.

## 15. Open questions / future work

- **Bundle budgets (exact thresholds for SC6)** to be set in Phase 11 from current measurements. Suggestion: main chunk ≤ 3 MB; total bundle (incl. all lazy chunks loaded) ≤ 8 MB.
- **Visual regression tooling.** happy-dom is preferred for speed; switch to Playwright only if happy-dom can't render Crepe popovers cleanly. Decision deferred to Phase 2 implementer.
- **Performance baseline.** Captured during Phase 11 implementation; PR-regression threshold (-20% allowed) is approximate and may be tuned after first 2-3 runs.
- **`knot-mcp` design (post-v0.1.0)** is intentionally NOT scoped here. The contract laid in M2 makes it tractable; the actual MCP server (companion mode vs remote-control mode vs both) is a separate brainstorming session post-v0.1.0.
- **Typora-parity verification methodology (SC1, SC3).** Currently informal ("side-by-side review"). Consider formalizing as a checklist in `docs/dev/typora-parity-checklist.md` during Phase 3 or 4.

---

*This spec is the baseline for the M2 implementation plan, generated next via the `writing-plans` skill.*
