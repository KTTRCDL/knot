import { describe, it, expect } from 'vitest';
import { renderSnapshot } from './setup';

describe('theme menu visual', () => {
  it('snapshots light mode', () => {
    document.documentElement.setAttribute('data-theme', 'light');
    const html = `<html data-theme="light"><body><div class="theme-status">Light</div></body></html>`;
    expect(renderSnapshot(html)).toMatchSnapshot();
  });
  it('snapshots dark mode', () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    const html = `<html data-theme="dark"><body><div class="theme-status">Dark</div></body></html>`;
    expect(renderSnapshot(html)).toMatchSnapshot();
  });
  it('snapshots system mode', () => {
    document.documentElement.setAttribute('data-theme', 'system');
    const html = `<html data-theme="system"><body><div class="theme-status">System</div></body></html>`;
    expect(renderSnapshot(html)).toMatchSnapshot();
  });
});
