import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderMermaidInto, resetMermaidForThemeChange } from '../renderers/mermaid';

// ---------------------------------------------------------------------------
// Mermaid mock — we only test the KNOT wrapper, not mermaid internals.
// The real mermaid module is heavy and has browser-specific dependencies that
// won't work in jsdom.
// ---------------------------------------------------------------------------

const mockRender = vi.fn(async (_id: string, _src: string) => {
  return { svg: '<svg><!-- mock diagram --></svg>' };
});

vi.mock('mermaid', () => ({
  default: {
    initialize: vi.fn(),
    render: mockRender,
  },
}));

describe('mermaid renderer', () => {
  beforeEach(() => {
    mockRender.mockClear();
    resetMermaidForThemeChange();
  });

  describe('renderMermaidInto', () => {
    it('renders SVG for a valid mermaid source', async () => {
      const target = document.createElement('div');
      await renderMermaidInto(target, 'flowchart LR\n  A --> B');
      expect(target.innerHTML).toContain('<svg');
      expect(target.innerHTML).toContain('mock diagram');
    });

    it('returns cached result without re-rendering for same source', async () => {
      const target1 = document.createElement('div');
      const target2 = document.createElement('div');
      await renderMermaidInto(target1, 'flowchart LR\n  A --> B');
      await renderMermaidInto(target2, 'flowchart LR\n  A --> B');
      // mermaid.render should only have been called once (first call only)
      expect(mockRender).toHaveBeenCalledTimes(1);
      // Both targets should have the same SVG content
      expect(target1.innerHTML).toBe(target2.innerHTML);
    });

    it('renders different SVG for different sources', async () => {
      const target1 = document.createElement('div');
      const target2 = document.createElement('div');
      await renderMermaidInto(target1, 'flowchart LR\n  A --> B');
      await renderMermaidInto(target2, 'flowchart TD\n  X --> Y');
      // Each distinct source should trigger render
      expect(mockRender).toHaveBeenCalledTimes(2);
    });

    it('shows error element when mermaid render throws', async () => {
      mockRender.mockRejectedValueOnce(new Error('Parse error at line 1'));

      const target = document.createElement('div');
      await renderMermaidInto(target, 'invalid syntax');
      const errorEl = target.querySelector('.knot-mermaid-error');
      expect(errorEl).not.toBeNull();
      expect(errorEl?.textContent).toContain('Parse error');
    });
  });

  describe('resetMermaidForThemeChange', () => {
    it('clears the SVG cache so next render calls mermaid again', async () => {
      const target = document.createElement('div');
      await renderMermaidInto(target, 'flowchart LR\n  A --> B');
      expect(mockRender).toHaveBeenCalledTimes(1);

      resetMermaidForThemeChange();

      const target2 = document.createElement('div');
      await renderMermaidInto(target2, 'flowchart LR\n  A --> B');
      // Even though source is the same, cache was cleared, so mermaid.render called again
      expect(mockRender).toHaveBeenCalledTimes(2);
    });
  });
});
