import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const taskListMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <div class="milkdown">
        <ul class="task-list">
          <li class="milkdown-list-item-block">
            <div class="label-wrapper">
              <div class="label checked">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                </svg>
              </div>
            </div>
            <div class="content-dom"><p>Buy groceries</p></div>
          </li>
          <li class="milkdown-list-item-block">
            <div class="label-wrapper">
              <div class="label unchecked">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="18" height="18" rx="2"/>
                </svg>
              </div>
            </div>
            <div class="content-dom"><p>Walk the dog</p></div>
          </li>
          <li class="milkdown-list-item-block">
            <div class="label-wrapper">
              <div class="label unchecked">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="18" height="18" rx="2"/>
                </svg>
              </div>
            </div>
            <div class="content-dom"><p>Write docs</p></div>
          </li>
        </ul>
      </div>
    </body>
  </html>
`;

describe('task list visual', () => {
  it('snapshots task list in light mode', () => {
    expect(renderSnapshot(taskListMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots task list in dark mode', () => {
    expect(renderSnapshot(taskListMarkup('dark'))).toMatchSnapshot();
  });
});
