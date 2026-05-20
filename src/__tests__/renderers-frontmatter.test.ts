import { describe, it, expect } from 'vitest';
import { parseFrontmatter, frontmatterPlugin, frontmatterSchema } from '../renderers/frontmatter';

describe('parseFrontmatter', () => {
  it('parses valid YAML into a structured object', () => {
    const result = parseFrontmatter('title: My Post\ntags: [dev, js]\npublished: true');
    expect(result.error).toBeNull();
    expect(result.parsed).not.toBeNull();
    expect(result.parsed?.title).toBe('My Post');
    expect(result.parsed?.tags).toEqual(['dev', 'js']);
    expect(result.parsed?.published).toBe(true);
  });

  it('returns null parsed and an error for invalid YAML', () => {
    const result = parseFrontmatter('key: [unclosed array');
    expect(result.parsed).toBeNull();
    expect(result.error).not.toBeNull();
    expect(typeof result.error).toBe('string');
  });

  it('handles empty string gracefully', () => {
    const result = parseFrontmatter('');
    expect(result.error).toBeNull();
    // yaml.load('') returns undefined, map to null for consistency
    expect(result.parsed == null).toBe(true);
  });

  it('handles null-like YAML value', () => {
    const result = parseFrontmatter('key: ~');
    expect(result.error).toBeNull();
    expect(result.parsed).not.toBeNull();
    expect(result.parsed?.key).toBeNull();
  });

  it('handles numeric values', () => {
    const result = parseFrontmatter('count: 42\nenabled: true');
    expect(result.error).toBeNull();
    expect(result.parsed?.count).toBe(42);
    expect(result.parsed?.enabled).toBe(true);
  });
});

describe('frontmatterPlugin', () => {
  it('is an array with 3 elements', () => {
    expect(Array.isArray(frontmatterPlugin)).toBe(true);
    expect(frontmatterPlugin).toHaveLength(3);
  });

  it('includes the schema node', () => {
    expect(frontmatterPlugin).toContain(frontmatterSchema);
  });
});
