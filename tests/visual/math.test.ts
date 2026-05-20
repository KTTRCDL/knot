import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const inlineMathMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <p>Inline math: <span class="katex">E=mc^2</span></p>
        </div>
      </main>
    </body>
  </html>
`;

const displayMathMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <div class="katex-display">
            <span class="katex">\\int_0^1 x \\, dx</span>
          </div>
        </div>
      </main>
    </body>
  </html>
`;

describe('math renderer visual', () => {
  it('snapshots inline math in light mode', () => {
    expect(renderSnapshot(inlineMathMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots inline math in dark mode', () => {
    expect(renderSnapshot(inlineMathMarkup('dark'))).toMatchSnapshot();
  });

  it('snapshots display math in light mode', () => {
    expect(renderSnapshot(displayMathMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots display math in dark mode', () => {
    expect(renderSnapshot(displayMathMarkup('dark'))).toMatchSnapshot();
  });
});
