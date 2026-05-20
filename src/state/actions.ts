import { useDocumentStore } from './document';
import { readFile } from '../io/readFile';
import { writeFile } from '../io/writeFile';
import { pickFileToOpen, pickFileToSave } from '../io/dialogs';

export function newDoc(): void {
  useDocumentStore.getState().reset();
}

export async function openDoc(): Promise<void> {
  const path = await pickFileToOpen();
  if (!path) return;
  const result = await readFile({ path });
  if (!result.ok) throw new Error(result.error.kind);
  useDocumentStore.getState().open({ path, content: result.value.content });
}

export async function saveDoc(): Promise<void> {
  const state = useDocumentStore.getState();
  let path = state.path;
  if (!path) {
    path = await pickFileToSave();
    if (!path) return;
  }
  const result = await writeFile({ path, content: state.content });
  if (!result.ok) throw new Error(result.error.kind);
  useDocumentStore.setState({ path, dirty: false });
}

export async function saveDocAs(): Promise<void> {
  const state = useDocumentStore.getState();
  const defaultName =
    state.path != null && state.path !== ''
      ? state.path.split('/').pop() ?? 'Untitled.md'
      : 'Untitled.md';
  const newPath = await pickFileToSave(defaultName);
  if (!newPath) return; // cancel — leave existing path intact
  const result = await writeFile({ path: newPath, content: state.content });
  if (!result.ok) throw new Error(result.error.kind);
  useDocumentStore.setState({ path: newPath, dirty: false });
}
