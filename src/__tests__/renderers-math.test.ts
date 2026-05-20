import { describe, it, expect, vi } from 'vitest';
import { renderMathInto } from '../renderers/math';

// Minimal mock for katex since we can't load the real katex CSS in jsdom
vi.mock('katex', () => {
  const render = vi.fn((src: string, target: HTMLElement, _opts: unknown) => {
    target.innerHTML = `<span class="katex-mock">${src}</span>`;
  });
  // Expose as default export
  const mockKatex = { render };
  return { default: mockKatex, render };
});

describe('renderMathInto', () => {
  it('renders katex span for valid inline math', async () => {
    const target = document.createElement('span');
    await renderMathInto(target, 'E=mc^2', false);
    expect(target.innerHTML).toContain('katex-mock');
    expect(target.innerHTML).toContain('E=mc^2');
  });

  it('renders katex display mode for display math', async () => {
    const target = document.createElement('div');
    await renderMathInto(target, '\\int_0^1 x dx', true);
    expect(target.innerHTML).toContain('katex-mock');
    expect(target.innerHTML).toContain('\\int_0^1 x dx');
  });

  it('shows error marker for invalid latex', async () => {
    // Override katex to throw for this test
    const katex = await import('katex');
    vi.mocked(katex.default.render).mockImplementationOnce(() => {
      throw new Error('ParseError');
    });

    const target = document.createElement('span');
    await renderMathInto(target, '\\bad', false);
    const errorEl = target.querySelector('.knot-math-error');
    expect(errorEl).not.toBeNull();
    expect(errorEl?.textContent).toBe('⚠︎');
  });
});
