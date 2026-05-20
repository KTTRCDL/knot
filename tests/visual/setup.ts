import { beforeAll, afterAll } from 'vitest';
import { Window } from 'happy-dom';

declare global {
  // eslint-disable-next-line no-var
  var __knotWindow__: Window | undefined;
}

beforeAll(() => {
  const w = new Window({ width: 1024, height: 768 });
  globalThis.__knotWindow__ = w;
  globalThis.document = w.document as unknown as Document;
  globalThis.window = w as unknown as Window & typeof globalThis;
});

afterAll(() => {
  globalThis.__knotWindow__?.close();
});

export function renderSnapshot(html: string): string {
  const w = globalThis.__knotWindow__!;
  const container = w.document.createElement('div');
  container.innerHTML = html;
  w.document.body.appendChild(container);
  return container.outerHTML
    .replace(/\s+data-reactid="[^"]*"/g, '')
    .replace(/\s+id="r-\d+"/g, '');
}
