import { describe, it, expect } from 'vitest';
import { indexFootnotes, type Footnote } from '../renderers/footnotes';

describe('indexFootnotes', () => {
  it('returns Map keyed by label', () => {
    const definitions: Footnote[] = [
      { id: 'fn-1', label: '1', contentHtml: 'First footnote' },
      { id: 'fn-2', label: '2', contentHtml: 'Second footnote' },
    ];
    const map = indexFootnotes(definitions);
    expect(map.size).toBe(2);
    expect(map.get('1')?.contentHtml).toBe('First footnote');
    expect(map.get('2')?.contentHtml).toBe('Second footnote');
  });

  it('returns empty map for empty list', () => {
    const map = indexFootnotes([]);
    expect(map.size).toBe(0);
  });

  it('handles duplicate labels (last wins)', () => {
    const definitions: Footnote[] = [
      { id: 'fn-1', label: 'dup', contentHtml: 'First' },
      { id: 'fn-2', label: 'dup', contentHtml: 'Second' },
    ];
    const map = indexFootnotes(definitions);
    expect(map.size).toBe(1);
    expect(map.get('dup')?.contentHtml).toBe('Second');
  });
});
