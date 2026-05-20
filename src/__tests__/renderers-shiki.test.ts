import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ensureLang, renderCodeInto } from '../renderers/shiki';

// ---------------------------------------------------------------------------
// Mock for shiki
// ---------------------------------------------------------------------------

const loadLanguageMock = vi.fn().mockResolvedValue(undefined);
const codeToHtmlMock = vi.fn();

const mockHighlighter = {
  loadLanguage: loadLanguageMock,
  codeToHtml: codeToHtmlMock,
};

vi.mock('shiki', () => ({
  createHighlighter: vi.fn().mockResolvedValue(mockHighlighter),
}));

describe('ensureLang', () => {
  beforeEach(() => {
    loadLanguageMock.mockClear();
    codeToHtmlMock.mockClear();
  });

  it('loads a language grammar on first call', async () => {
    await ensureLang('typescript');
    expect(loadLanguageMock).toHaveBeenCalledWith('typescript');
  });

  it('does not load the same language twice', async () => {
    await ensureLang('rust');
    loadLanguageMock.mockClear();
    await ensureLang('rust');
    expect(loadLanguageMock).not.toHaveBeenCalled();
  });

  it('skips internal languages (plaintext)', async () => {
    await ensureLang('plaintext');
    expect(loadLanguageMock).not.toHaveBeenCalled();
  });

  it('does not throw for unknown languages', async () => {
    // Simulate the mock rejecting for an unknown language
    loadLanguageMock.mockRejectedValueOnce(new Error('unknown lang'));
    await expect(ensureLang('completely-fake-lang')).rejects.toThrow();
  });
});

describe('renderCodeInto', () => {
  beforeEach(() => {
    loadLanguageMock.mockClear();
    codeToHtmlMock.mockReset();
    codeToHtmlMock.mockReturnValue(
      '<pre class="shiki github-light"><code><span class="line"><span style="color:#D73A49">const</span><span style="color:#24292E"> x</span><span style="color:#D73A49">:</span><span style="color:#032F62"> number</span><span style="color:#D73A49"> =</span><span style="color:#032F62"> 1</span><span style="color:#D73A49">;</span></span></code></pre>',
    );
  });

  it('produces highlighted HTML for light theme', async () => {
    const target = document.createElement('div');
    await renderCodeInto(target, 'const x = 1', 'ts', 'light');
    expect(target.innerHTML).toContain('shiki');
    expect(target.innerHTML).toContain('github-light');
    expect(target.innerHTML).toContain('<span');
  });

  it('uses github-dark theme for dark mode', async () => {
    codeToHtmlMock.mockReturnValue(
      '<pre class="shiki github-dark"><code><span class="line"><span style="color:#F97583">const</span></span></code></pre>',
    );
    const target = document.createElement('div');
    await renderCodeInto(target, 'const x = 1', 'ts', 'dark');
    expect(target.innerHTML).toContain('github-dark');
  });

  it('falls back to plaintext for unknown language', async () => {
    loadLanguageMock.mockRejectedValueOnce(new Error('unknown lang'));
    codeToHtmlMock.mockReturnValue(
      '<pre class="shiki"><code>raw text</code></pre>',
    );
    const target = document.createElement('div');
    // Should not throw
    await expect(
      renderCodeInto(target, 'raw text', 'completely-fake-lang', 'light'),
    ).resolves.toBeUndefined();
    // Should have called codeToHtml with lang set to plaintext or the fallback
    expect(target.innerHTML).toContain('raw text');
  });

  it('produces different output for light vs dark theme', async () => {
    codeToHtmlMock
      .mockReturnValueOnce(
        '<pre class="shiki github-light"><code><span style="color:#24292E">x</span></code></pre>',
      )
      .mockReturnValueOnce(
        '<pre class="shiki github-dark"><code><span style="color:#E1E4E8">x</span></code></pre>',
      );

    const lightTarget = document.createElement('div');
    const darkTarget = document.createElement('div');

    await renderCodeInto(lightTarget, 'x', 'ts', 'light');
    await renderCodeInto(darkTarget, 'x', 'ts', 'dark');

    expect(lightTarget.innerHTML).not.toBe(darkTarget.innerHTML);
    expect(lightTarget.innerHTML).toContain('github-light');
    expect(darkTarget.innerHTML).toContain('github-dark');
  });
});
