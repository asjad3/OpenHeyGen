// @vitest-environment jsdom
// .mts because the boundary check treats every .ts file here as page code, which may not import vitest.
import 'fake-indexeddb/auto';
import type { Project } from '@openheygen/contracts';
import { openStore, type StudioStore } from '@openheygen/studio-core';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { draftProject } from '../pages/common/projects.ts';
import { AppProvider } from '../services.tsx';
import Studio from './studio.tsx';

let store: StudioStore; let root: Root; let n = 0; let project: Project;
const find = <T extends Element = HTMLButtonElement>(selector: string) => vi.waitFor(() => { const el = document.querySelector<T & Element>(selector); expect(el).not.toBeNull(); return el!; });
const press = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
/** Returns false when the studio took the key for itself. */
const undoKey = async (on: Element, shiftKey = false) => {
  let left = true;
  await act(async () => { left = on.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey, bubbles: true, cancelable: true })); });
  return left;
};
const title = () => document.querySelector<HTMLTextAreaElement>('#ed-title')!.value;
const layers = () => document.querySelectorAll('.ed-box[aria-label="Logo"]').length;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  HTMLCanvasElement.prototype.getContext = () => null;
  // The test database keeps no real files, so there is nothing to make an address from.
  URL.createObjectURL = () => 'blob:test'; URL.revokeObjectURL = () => {};
  HTMLImageElement.prototype.decode = () => Promise.resolve();
  localStorage.setItem('ov.settings', JSON.stringify({ sources: { script: 'openai-compatible' } }));
  store = await openStore(`studio-undo-${n++}`);
  await store.assets.put({ id: 'logo', kind: 'image', name: 'Logo', blob: new Blob(['abc'], { type: 'image/png' }), createdAt: 1 });
  project = draftProject({ title: 'Mine' });
  await store.projects.put(project);
  location.hash = `#/studio/${project.id}`;
  document.body.innerHTML = '<div></div>';
  root = createRoot(document.body.firstElementChild!);
  await act(async () => { root.render(createElement(AppProvider, { store, children: createElement(Studio) })); });
});
afterEach(async () => { await act(async () => root.unmount()); localStorage.clear(); vi.unstubAllGlobals(); });

describe('deleting a picture from the library', () => {
  it('stops undo and redo from bringing back a layer that has no picture', async () => {
    await press(await find('button[aria-label="Media"]'));
    await press(await find('button[title="Add as a movable layer"]'));
    expect(layers()).toBe(1);
    await undoKey(document.body);
    expect(layers()).toBe(0);
    await press(await find('button[aria-label="Delete Logo"]'));
    await vi.waitFor(async () => expect(await store.assets.get('logo')).toBeUndefined());
    await undoKey(document.body, true);
    expect(layers()).toBe(0);
  });
});

describe('the undo key in a box that is not part of the project', () => {
  const rename = async () => {
    const box = await find<HTMLTextAreaElement>('#ed-title');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, 'Renamed');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(title()).toBe('Renamed');
  };
  it('leaves the project alone in an AI prompt', async () => {
    await rename();
    await press(await find('button[aria-label="AI tools"]'));
    expect(await undoKey(await find('textarea[placeholder^="Explain"]'))).toBe(true);
    expect(title()).toBe('Renamed');
  });
  it('still undoes the project from the title', async () => {
    await rename();
    expect(await undoKey(await find('#ed-title'))).toBe(false);
    expect(title()).toBe('Mine');
  });
});
