import { describe, it, expect, beforeEach } from 'vitest';
import { injectThemeCss, clearThemeCss } from '../themes/injectThemeCss';

describe('injectThemeCss', () => {
  beforeEach(() => {
    clearThemeCss();
  });

  it('injects a style element with the given CSS', () => {
    injectThemeCss(':root { --knot-bg: red; }');
    const style = document.getElementById('knot-user-theme');
    expect(style).not.toBeNull();
    expect(style!.tagName).toBe('STYLE');
    expect(style!.textContent).toContain('--knot-bg');
  });

  it('replaces existing style on second call', () => {
    injectThemeCss(':root { --knot-bg: red; }');
    injectThemeCss(':root { --knot-bg: blue; }');
    const styles = document.querySelectorAll('#knot-user-theme');
    expect(styles.length).toBe(1);
    expect(styles[0].textContent).toContain('blue');
  });

  it('preserves other styles in the head', () => {
    const existing = document.createElement('style');
    existing.id = 'existing-style';
    existing.textContent = 'body { margin: 0; }';
    document.head.appendChild(existing);
    injectThemeCss(':root { --knot-bg: red; }');
    expect(document.getElementById('existing-style')).not.toBeNull();
    existing.remove();
  });
});

describe('clearThemeCss', () => {
  it('removes the knot-user-theme element', () => {
    injectThemeCss(':root { }');
    expect(document.getElementById('knot-user-theme')).not.toBeNull();
    clearThemeCss();
    expect(document.getElementById('knot-user-theme')).toBeNull();
  });

  it('does nothing when no element exists', () => {
    clearThemeCss(); // should not throw
    expect(document.getElementById('knot-user-theme')).toBeNull();
  });
});
