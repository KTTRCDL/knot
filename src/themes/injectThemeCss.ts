/**
 * Inject or clear a user theme CSS <style> element.
 *
 * The injected style is given id="knot-user-theme" and is placed in
 * <head>. Calling injectThemeCss replaces any existing element with
 * the same id, so only one user-theme style is ever active.
 *
 * clearThemeCss removes the element entirely, restoring the app's
 * default CSS variable values.
 */

const STYLE_ID = 'knot-user-theme';

export function injectThemeCss(css: string): void {
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = css;
}

export function clearThemeCss(): void {
  const style = document.getElementById(STYLE_ID);
  if (style) {
    style.remove();
  }
}
