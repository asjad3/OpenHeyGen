// @vitest-environment jsdom
// .mts because the boundary check treats every .ts file here as page code, which may not import vitest.
import 'fake-indexeddb/auto';
import type { Project } from '@openheygen/contracts';
import { openStore, type StudioStore } from '@openheygen/studio-core';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../../services.tsx';
import { draftProject, duplicateProject, projectAssetIds } from '../common/projects.ts';
import Projects from '../projects.tsx';

// Cards paint a canvas, which jsdom does not have. The buttons under test are their children.
vi.mock('../common/project-card.tsx', () => ({ ProjectCard: ({ children }: { children: unknown }) => createElement('li', null, children as never) }));

let store: StudioStore; let root: Root; let n = 0; let original: Project; let copy: Project; let asset: string;
const button = (label: string) => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === label);
const click = async (label: string) => {
  await vi.waitFor(() => expect(button(label)?.disabled).toBe(false));
  await act(async () => { button(label)!.click(); });
};

const offered = (title: string) => vi.waitFor(() => expect(document.querySelector('.pg-undo')?.textContent).toContain(`Deleted "${title}"`));

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  store = await openStore(`undo-delete-${n++}`);
  asset = 'music-1';
  await store.assets.put({ id: asset, kind: 'audio', name: 'music', blob: new Blob(['abc'], { type: 'audio/mpeg' }), createdAt: 1 });
  original = { ...draftProject({ title: 'Original' }), music: { assetId: asset, name: 'music', volume: 0.3 } };
  copy = duplicateProject(original);
  await store.projects.put(original); await store.projects.put(copy);
  document.body.innerHTML = '<div></div>';
  root = createRoot(document.body.firstElementChild!);
  await act(async () => { root.render(createElement(AppProvider, { store, children: createElement(Projects) })); });
});
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

describe('deleting projects that share media', () => {
  it('keeps the media of the second one, so undo brings it back whole', async () => {
    await click('Delete Original');
    await offered('Original');
    await click('Delete Copy of Original');
    await offered('Copy of Original');
    await click('Undo');
    await vi.waitFor(async () => expect(await store.projects.get(copy.id)).toBeDefined());
    for (const id of projectAssetIds(copy)) expect(await store.assets.get(id)).toBeDefined();
  });
  it('removes the media once both are gone for good', async () => {
    await click('Delete Original');
    await offered('Original');
    await click('Delete Copy of Original');
    await offered('Copy of Original');
    await act(async () => root.unmount());
    await vi.waitFor(async () => expect(await store.assets.get(asset)).toBeUndefined());
    root = createRoot(document.body.firstElementChild!);
  });
});
