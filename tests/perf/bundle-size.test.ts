import { describe, it, expect } from 'vitest';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MAIN_CHUNK_BUDGET = 3_500_000; // 3.5 MB
const TOTAL_BUNDLE_BUDGET = 10_000_000; // 10 MB

describe('bundle size', () => {
  const dist = join(process.cwd(), 'dist', 'assets');
  let totalBytes = 0, mainBytes = 0;
  for (const f of readdirSync(dist)) {
    if (!f.endsWith('.js') && !f.endsWith('.css')) continue;
    const s = statSync(join(dist, f)); totalBytes += s.size;
    if (f.startsWith('main') || f.startsWith('index')) mainBytes += s.size;
  }
  it('main chunk under budget', () => { expect(mainBytes).toBeLessThan(MAIN_CHUNK_BUDGET); });
  it('total bundle under budget', () => { expect(totalBytes).toBeLessThan(TOTAL_BUNDLE_BUDGET); });
});
