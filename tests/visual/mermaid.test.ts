import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const mermaidFlowchartMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <pre spellcheck="false"><code class="language-mermaid">flowchart LR
  A --> B</code></pre>
          <div class="mermaid-rendered">
            <!-- mermaid SVG would be rendered here in the real app -->
          </div>
        </div>
      </main>
    </body>
  </html>
`;

describe('mermaid renderer visual', () => {
  it('snapshots mermaid block in light mode', () => {
    expect(renderSnapshot(mermaidFlowchartMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots mermaid block in dark mode', () => {
    expect(renderSnapshot(mermaidFlowchartMarkup('dark'))).toMatchSnapshot();
  });
});
