import { describe, it, expect } from 'vitest';
import { tablesPlugin } from '../renderers/tables';
import { columnResizingPlugin, tableEditingPlugin } from '@milkdown/preset-gfm';

describe('tablesPlugin', () => {
  it('is an array with 2 elements', () => {
    expect(Array.isArray(tablesPlugin)).toBe(true);
    expect(tablesPlugin).toHaveLength(2);
  });

  it('includes columnResizingPlugin', () => {
    expect(tablesPlugin).toContain(columnResizingPlugin);
  });

  it('includes tableEditingPlugin', () => {
    expect(tablesPlugin).toContain(tableEditingPlugin);
  });
});
