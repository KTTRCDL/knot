import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

const collapsedFrontmatterMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <div class="frontmatter-block">
            <span class="frontmatter-summary">3 fields</span>
          </div>
          <h1>My Post</h1>
          <p>Content goes here.</p>
        </div>
      </main>
    </body>
  </html>
`;

const expandedFrontmatterMarkup = (theme: string) => `
  <html data-theme="${theme}">
    <body>
      <main class="knot-content">
        <div class="milkdown">
          <div class="frontmatter-block expanded">
            <div class="frontmatter-field">
              <span class="frontmatter-key">title</span>
              <span class="frontmatter-value">My Post</span>
            </div>
            <div class="frontmatter-field">
              <span class="frontmatter-key">created</span>
              <span class="frontmatter-value">2026-05-21</span>
            </div>
            <div class="frontmatter-field">
              <span class="frontmatter-key">tags</span>
              <span class="frontmatter-value">["dev","js"]</span>
            </div>
          </div>
          <h1>My Post</h1>
          <p>Content goes here.</p>
        </div>
      </main>
    </body>
  </html>
`;

describe('frontmatter renderer visual', () => {
  it('snapshots collapsed frontmatter in light mode', () => {
    expect(renderSnapshot(collapsedFrontmatterMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots collapsed frontmatter in dark mode', () => {
    expect(renderSnapshot(collapsedFrontmatterMarkup('dark'))).toMatchSnapshot();
  });

  it('snapshots expanded frontmatter in light mode', () => {
    expect(renderSnapshot(expandedFrontmatterMarkup('light'))).toMatchSnapshot();
  });

  it('snapshots expanded frontmatter in dark mode', () => {
    expect(renderSnapshot(expandedFrontmatterMarkup('dark'))).toMatchSnapshot();
  });
});
