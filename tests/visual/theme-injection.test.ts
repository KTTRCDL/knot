import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const headWithThemeStyle = (css: string) => `
  <html>
    <head>
      <style id="knot-user-theme">${css}</style>
    </head>
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <p>Hello theme world.</p>
        </div>
      </main>
    </body>
  </html>
`;

describe('theme injection visual', () => {
  it('snapshots DOM with injected light user theme', () => {
    const css = ':root { --knot-bg: #ffffff; --knot-fg: #1a1a1f; }';
    expect(renderSnapshot(headWithThemeStyle(css))).toMatchSnapshot();
  });

  it('snapshots DOM with injected dark user theme', () => {
    const css = ':root { --knot-bg: #1c1c1f; --knot-fg: #ececf1; }';
    expect(renderSnapshot(headWithThemeStyle(css))).toMatchSnapshot();
  });
});
