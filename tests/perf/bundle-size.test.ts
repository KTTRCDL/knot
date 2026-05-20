import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Budgets — established by first measurement after M2 renderers landed.
// The main entry chunk is Vite's largest JS file (index-<hash>.js).
// Grammar/language chunks are lazy-loaded and excluded from main budget.
const MAIN_CHUNK_BUDGET = 2_100_000;  // 2.1 MB (~1.7 MB measured + headroom)
const TOTAL_BUNDLE_BUDGET = 18_000_000; // 18 MB (~15.5 MB measured + headroom)

describe('bundle size', () => {
  const dist = join(process.cwd(), 'dist', 'assets');

  // Skip if dist doesn't exist (no build yet — e.g. in unit-test-only CI step).
  if (!existsSync(dist)) {
    // eslint-disable-next-line no-console
    console.warn(`dist/assets not found at ${dist} — skipping bundle size checks`);
    it('skipped (no build)', () => {});
    return;
  }

  let totalBytes = 0;
  let mainBytes = 0;
  let mainFound = false;

  const files = readdirSync(dist).filter((f) => f.endsWith('.js') || f.endsWith('.css'));

  for (const f of files) {
    const s = statSync(join(dist, f));
    totalBytes += s.size;
  }

  // Vite names the entry chunk index-<hash>.js. It is the largest JS file.
  const entryJs = files
    .filter((f) => f.endsWith('.js'))
    .sort((a, b) => statSync(join(dist, b)).size - statSync(join(dist, a)).size)[0];

  if (entryJs) {
    mainBytes = statSync(join(dist, entryJs)).size;
    mainFound = true;
  }

  it('entry chunk under budget', () => {
    expect(mainFound).toBe(true);
    expect(mainBytes).toBeLessThan(MAIN_CHUNK_BUDGET);
  });

  it('total bundle under budget', () => {
    expect(totalBytes).toBeLessThan(TOTAL_BUNDLE_BUDGET);
  });
});
