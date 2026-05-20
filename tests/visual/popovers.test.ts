import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const popoverMarkup = (theme: string, kind: string) => {
  switch (kind) {
    case 'slash-menu':
      return `
<html data-theme="${theme}">
  <body>
    <div class="milkdown">
      <div class="milkdown-slash-menu" data-show="true">
        <div class="menu-groups">
          <div class="menu-group">
            <h6>Basic</h6>
            <ul>
              <li class="active">Heading</li>
              <li>Code Block</li>
              <li>Table</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </body>
</html>`;
    case 'toolbar':
      return `
<html data-theme="${theme}">
  <body>
    <div class="milkdown">
      <div class="milkdown-toolbar" data-show="true">
        <div class="toolbar-item active">B</div>
        <div class="toolbar-item">I</div>
        <div class="divider"></div>
        <div class="toolbar-item">U</div>
        <div class="toolbar-item">S</div>
      </div>
    </div>
  </body>
</html>`;
    case 'block-handle':
      return `
<html data-theme="${theme}">
  <body>
    <div class="milkdown">
      <div class="milkdown-block-handle">
        <div class="operation-item">+</div>
        <div class="operation-item">::</div>
      </div>
    </div>
  </body>
</html>`;
    case 'link-tooltip':
      return `
<html data-theme="${theme}">
  <body>
    <div class="milkdown">
      <div class="milkdown-link-preview" data-show="true">
        <div class="link-preview">
          <a class="link-display" href="https://example.com">https://example.com</a>
          <div class="link-icon">E</div>
        </div>
      </div>
    </div>
  </body>
</html>`;
    default:
      return `<html data-theme="${theme}"><body></body></html>`;
  }
};

describe('popovers visual', () => {
  for (const theme of ['light', 'dark'] as const) {
    for (const kind of ['slash-menu', 'toolbar', 'block-handle', 'link-tooltip'] as const) {
      it(`snapshots ${kind} in ${theme} mode`, () => {
        expect(renderSnapshot(popoverMarkup(theme, kind))).toMatchSnapshot();
      });
    }
  }
});
