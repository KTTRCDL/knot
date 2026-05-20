import { describe, it, expect } from 'vitest';
import axe from 'axe-core';

function createEditorSurface(): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = `
    <div class="milkdown" role="region" aria-label="Editor content">
      <h1>Document Title</h1>
      <p>A paragraph with <strong>bold</strong>, <em>italic</em>, and <a href="#">a link</a>.</p>
      <ul>
        <li>List item one</li>
        <li>List item two</li>
      </ul>
      <ol>
        <li>Ordered one</li>
        <li>Ordered two</li>
      </ol>
      <blockquote>
        <p>A blockquote citation.</p>
      </blockquote>
      <pre><code>const x = 1;</code></pre>
      <table>
        <thead><tr><th>Header</th></tr></thead>
        <tbody><tr><td>Cell</td></tr></tbody>
      </table>
      <div class="knot-math-error" title="Parse error">⚠︎</div>
    </div>
  `;
  return container;
}

describe('editor a11y', () => {
  it('has no critical violations on the editor surface', async () => {
    const container = createEditorSurface();
    document.body.appendChild(container);

    const result = await axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    });

    document.body.removeChild(container);

    const critical = result.violations.filter((v) => v.impact === 'critical');
    expect(critical).toHaveLength(0);
  });

  it('has no violations on heading structure', async () => {
    const container = createEditorSurface();
    document.body.appendChild(container);

    const result = await axe.run(document, {
      runOnly: ['empty-heading', 'heading-order'],
    });

    document.body.removeChild(container);
    expect(result.violations).toHaveLength(0);
  });
});
