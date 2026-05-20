import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const editorMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <div class="editor">
            <h1>Hello KNOT</h1>
            <p>Inline <code>code</code>.</p>
          </div>
        </div>
      </main>
    </body>
  </html>
`;

describe('editor pane visual', () => {
  it('snapshots light mode', () => { expect(renderSnapshot(editorMarkup('light'))).toMatchSnapshot(); });
  it('snapshots dark mode', () => { expect(renderSnapshot(editorMarkup('dark'))).toMatchSnapshot(); });
});
