import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const footnotesMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <p>Body text with a footnote.<sup class="footnote-ref" data-label="1">[1]</sup></p>
          <div class="footnote-definitions">
            <ol>
              <li class="footnote-definition">The footnote content.</li>
            </ol>
          </div>
        </div>
      </main>
    </body>
  </html>
`;

describe('footnotes visual', () => {
  it('snapshots footnote markers and definitions in light mode', () => {
    expect(renderSnapshot(footnotesMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots footnote markers and definitions in dark mode', () => {
    expect(renderSnapshot(footnotesMarkup('dark'))).toMatchSnapshot();
  });
});
