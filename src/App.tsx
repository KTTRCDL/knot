import { useEffect, useState } from 'react';
import { Editor } from './editor/Editor';
import { useDocumentStore } from './state/document';
import { useThemeStore } from './state/theme';
import { newDoc, openDoc, saveDoc, saveDocAs } from './state/actions';
import { registerMenuEvents } from './menu/menuEvents';
import { safeAction } from './lib/safeAction';
import type { Result, KnotError } from './io/result';
import styles from './App.module.css';

const WELCOME = `# Welcome to KNOT

KNOT is Not Only Typora. Start typing.`;

export default function App() {
  const path = useDocumentStore((s) => s.path);
  const content = useDocumentStore((s) => s.content);
  const setContent = useDocumentStore((s) => s.setContent);
  const open = useDocumentStore((s) => s.open);
  const [editorKey, setEditorKey] = useState(0);

  useEffect(() => {
    open({ path: '', content: WELCOME });
    // Bump key once after seeding the welcome content so the Editor mounts
    // with the right initialContent (mount-once contract).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEditorKey((k) => k + 1);
  }, [open]);

  useEffect(() => {
    const remountAndRun = async (
      fn: () => Promise<Result<void, KnotError>>
    ): Promise<Result<void, KnotError>> => {
      const result = await fn();
      if (result.ok) setEditorKey((k) => k + 1);
      return result;
    };
    const setMode = useThemeStore.getState().setMode;
    const promise = registerMenuEvents({
      'menu.file.new': () => { void safeAction('New', () => remountAndRun(newDoc)); },
      'menu.file.open': () => { void safeAction('Open', () => remountAndRun(openDoc)); },
      'menu.file.save': () => { void safeAction('Save', () => saveDoc()); },
      'menu.file.save_as': () => { void safeAction('Save As', () => saveDocAs()); },
      'view.theme.light': () => setMode('light'),
      'view.theme.dark': () => setMode('dark'),
      'view.theme.system': () => setMode('system'),
    });
    return () => {
      void promise.then((unlisten) => unlisten());
    };
  }, []);

  return (
    <div className={styles.app}>
      <header className={styles.titlebar}>
        <span className={styles.title}>{path ? path.split('/').pop() : 'Untitled'}</span>
      </header>
      <Editor key={editorKey} initialContent={content} onChange={setContent} />
    </div>
  );
}
