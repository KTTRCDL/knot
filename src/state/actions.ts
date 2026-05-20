import { useDocumentStore } from './document';
import { readFile } from '../io/readFile';
import { writeFile } from '../io/writeFile';
import { pickFileToOpen, pickFileToSave } from '../io/dialogs';
import type { Result, KnotError } from '../io/result';

export async function newDoc(): Promise<Result<void, KnotError>> {
  useDocumentStore.getState().reset();
  return { ok: true, value: undefined };
}

export async function openDoc(): Promise<Result<void, KnotError>> {
  const path = await pickFileToOpen();
  if (!path) return { ok: true, value: undefined };
  const result = await readFile({ path });
  if (!result.ok) return result;
  useDocumentStore.getState().open({ path, content: result.value.content });
  return { ok: true, value: undefined };
}

export async function saveDoc(): Promise<Result<void, KnotError>> {
  const state = useDocumentStore.getState();
  let path = state.path;
  if (!path) {
    path = await pickFileToSave();
    if (!path) return { ok: true, value: undefined };
  }
  const result = await writeFile({ path, content: state.content });
  if (!result.ok) return result;
  useDocumentStore.setState({ path, dirty: false });
  return { ok: true, value: undefined };
}

export async function saveDocAs(): Promise<Result<void, KnotError>> {
  const state = useDocumentStore.getState();
  const defaultName =
    state.path != null && state.path !== ''
      ? state.path.split('/').pop() ?? 'Untitled.md'
      : 'Untitled.md';
  const newPath = await pickFileToSave(defaultName);
  if (!newPath) return { ok: true, value: undefined }; // cancel — leave existing path intact
  const result = await writeFile({ path: newPath, content: state.content });
  if (!result.ok) return result;
  useDocumentStore.setState({ path: newPath, dirty: false });
  return { ok: true, value: undefined };
}
