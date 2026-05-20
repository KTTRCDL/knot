import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useDocumentStore } from '../document';

vi.mock('../../io/readFile', () => ({ readFile: vi.fn() }));
vi.mock('../../io/writeFile', () => ({ writeFile: vi.fn() }));
vi.mock('../../io/dialogs', () => ({ pickFileToOpen: vi.fn(), pickFileToSave: vi.fn() }));

import { readFile } from '../../io/readFile';
import { writeFile } from '../../io/writeFile';
import { pickFileToOpen, pickFileToSave } from '../../io/dialogs';
import { newDoc, openDoc, saveDoc, saveDocAs } from '../actions';

beforeEach(() => {
  vi.clearAllMocks();
  useDocumentStore.getState().reset();
});

describe('document actions', () => {
  it('newDoc clears the store to an untitled empty doc', async () => {
    useDocumentStore.getState().open({ path: '/x.md', content: 'old' });
    await newDoc();
    const s = useDocumentStore.getState();
    expect(s.path).toBeNull();
    expect(s.content).toBe('');
    expect(s.dirty).toBe(false);
  });

  it('openDoc shows dialog, reads file, populates store', async () => {
    vi.mocked(pickFileToOpen).mockResolvedValue('/tmp/a.md');
    vi.mocked(readFile).mockResolvedValue({ ok: true, value: { content: '# hi' } });
    await openDoc();
    const s = useDocumentStore.getState();
    expect(s.path).toBe('/tmp/a.md');
    expect(s.content).toBe('# hi');
    expect(s.dirty).toBe(false);
  });

  it('openDoc does nothing when dialog is cancelled', async () => {
    vi.mocked(pickFileToOpen).mockResolvedValue(null);
    await openDoc();
    expect(readFile).not.toHaveBeenCalled();
  });

  it('saveDoc writes to existing path when set', async () => {
    useDocumentStore.getState().open({ path: '/tmp/a.md', content: 'x' });
    useDocumentStore.getState().setContent('y');
    vi.mocked(writeFile).mockResolvedValue({ ok: true, value: { bytesWritten: 1 } });
    await saveDoc();
    expect(writeFile).toHaveBeenCalledWith({ path: '/tmp/a.md', content: 'y' });
    expect(useDocumentStore.getState().dirty).toBe(false);
  });

  it('saveDoc shows save dialog when path is null, then writes', async () => {
    useDocumentStore.getState().setContent('hello');
    vi.mocked(pickFileToSave).mockResolvedValue('/tmp/new.md');
    vi.mocked(writeFile).mockResolvedValue({ ok: true, value: { bytesWritten: 5 } });
    await saveDoc();
    expect(writeFile).toHaveBeenCalledWith({ path: '/tmp/new.md', content: 'hello' });
    expect(useDocumentStore.getState().path).toBe('/tmp/new.md');
    expect(useDocumentStore.getState().dirty).toBe(false);
  });

  it('saveDoc aborts when save dialog cancelled', async () => {
    useDocumentStore.getState().setContent('hello');
    vi.mocked(pickFileToSave).mockResolvedValue(null);
    await saveDoc();
    expect(writeFile).not.toHaveBeenCalled();
  });

  it('saveDocAs writes to chosen path and updates store', async () => {
    useDocumentStore.getState().open({ path: '/tmp/old.md', content: 'data' });
    vi.mocked(pickFileToSave).mockResolvedValue('/tmp/new.md');
    vi.mocked(writeFile).mockResolvedValue({ ok: true, value: { bytesWritten: 4 } });
    await saveDocAs();
    expect(writeFile).toHaveBeenCalledWith({ path: '/tmp/new.md', content: 'data' });
    expect(useDocumentStore.getState().path).toBe('/tmp/new.md');
    expect(useDocumentStore.getState().dirty).toBe(false);
  });

  it('saveDocAs preserves existing path when dialog is cancelled', async () => {
    useDocumentStore.getState().open({ path: '/tmp/keep.md', content: 'data' });
    vi.mocked(pickFileToSave).mockResolvedValue(null);
    await saveDocAs();
    expect(writeFile).not.toHaveBeenCalled();
    // Critical: path must NOT be cleared just because dialog was cancelled
    expect(useDocumentStore.getState().path).toBe('/tmp/keep.md');
  });

  it('saveDocAs defaults the dialog name to the current basename', async () => {
    useDocumentStore.getState().open({ path: '/Users/me/notes/Q3.md', content: 'data' });
    vi.mocked(pickFileToSave).mockResolvedValue('/tmp/new.md');
    vi.mocked(writeFile).mockResolvedValue({ ok: true, value: { bytesWritten: 4 } });
    await saveDocAs();
    expect(pickFileToSave).toHaveBeenCalledWith('Q3.md');
  });
});
