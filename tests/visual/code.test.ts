import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const highlightedMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <div class="shiki-wrapper">
            <pre class="shiki light"><code><span style="color:#D73A49">const</span> x: <span style="color:#032F62">number</span> = <span style="color:#005CC5">1</span>;
</code></pre>
            <pre class="shiki dark"><code><span style="color:#F97583">const</span> x: <span style="color:#79B8FF">number</span> = <span style="color:#79B8FF">1</span>;
</code></pre>
          </div>
        </div>
      </main>
    </body>
  </html>
`;

const plainCodeMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <div class="shiki-wrapper">
            <pre class="shiki light"><code>function hello() { return "world"; }</code></pre>
            <pre class="shiki dark"><code>function hello() { return "world"; }</code></pre>
          </div>
        </div>
      </main>
    </body>
  </html>
`;

describe('code renderer visual', () => {
  it('snapshots TypeScript highlighted code in light mode', () => {
    expect(renderSnapshot(highlightedMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots TypeScript highlighted code in dark mode', () => {
    expect(renderSnapshot(highlightedMarkup('dark'))).toMatchSnapshot();
  });

  it('snapshots plain code block in light mode', () => {
    expect(renderSnapshot(plainCodeMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots plain code block in dark mode', () => {
    expect(renderSnapshot(plainCodeMarkup('dark'))).toMatchSnapshot();
  });
});
