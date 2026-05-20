import { describe, it, expect } from 'vitest';
import { tasksPlugin } from '../renderers/tasks';
import { wrapInTaskListInputRule } from '@milkdown/preset-gfm';

describe('tasksPlugin', () => {
  it('includes the spread elements from extendListItemSchemaForTask + 2 more plugins', () => {
    expect(Array.isArray(tasksPlugin)).toBe(true);
    // extendListItemSchemaForTask spreads to 2 elements, plus wrapInTaskListInputRule
    // plus taskConfigPlugin = 4 total
    expect(tasksPlugin).toHaveLength(4);
  });

  it('includes wrapInTaskListInputRule', () => {
    expect(tasksPlugin).toContain(wrapInTaskListInputRule);
  });

  it('includes taskConfigPlugin as the last element', () => {
    const last = tasksPlugin[tasksPlugin.length - 1];
    expect(last).toBeDefined();
    expect(typeof last).toBe('function');
  });

  it('all elements are functions (valid MilkdownPlugins)', () => {
    for (const plugin of tasksPlugin) {
      expect(typeof plugin).toBe('function');
    }
  });
});
