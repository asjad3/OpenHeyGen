// @vitest-environment jsdom
/** Every page opens, every link leads to a page, and every unfinished button says so. */
import 'fake-indexeddb/auto';
import { createProject, openStore, type StudioStore } from '@openheygen/studio-core';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { features } from '../features.ts';
import { AppProvider } from '../services.tsx';
import { App } from '../shell/app.tsx';
import { getStub, stubs, type StubId } from '../stubs/index.ts';
import { setUpBrowser } from './browser.ts';

let store: StudioStore; let root: Root; let n = 0; const errors = vi.spyOn(console, 'error');
beforeEach(async () => { setUpBrowser(); localStorage.clear(); sessionStorage.clear(); errors.mockClear(); document.body.innerHTML = '<div id="root"></div>'; store = await openStore(`pages-${n++}`); });
afterEach(async () => { await act(async () => root.unmount()); });

const wait = () => act(async () => { await new Promise((r) => { setTimeout(r, 10); }); });
async function until<T>(what: string, find: () => T | null | undefined | false): Promise<T> {
  for (let i = 0; i < 300; i++) { const hit = find(); if (hit) return hit; await wait(); }
  throw new Error(`Never found: ${what} on ${location.hash}. On screen: ${document.body.textContent?.slice(0, 1000)}`);
}
async function visit(path: string): Promise<void> {
  await act(async () => { location.hash = `#/${path}`; }); await wait();
  await until('the finished page', () => !document.querySelector('.pg-loading, [aria-busy=true]') && document.querySelector('main :is(h1, h2, h3), .ed h2'));
}
async function start(): Promise<void> {
  location.hash = '#/home'; root = createRoot(document.getElementById('root')!);
  await act(async () => root.render(<AppProvider store={store}><App /></AppProvider>));
}
/** One of everything, so that lists and single items are on screen too. */
async function fill(): Promise<string[]> {
  const photo = await store.addAsset({ kind: 'image', name: 'p', blob: new Blob(['photo'], { type: 'image/png' }) }); const video = await store.addAsset({ kind: 'video', name: 'v', blob: new Blob(['video'], { type: 'video/mp4' }) });
  await store.avatars.put({ id: 'a', name: 'Ada', photoAssetId: photo.id, consent: { basis: 'self', attestedAt: 1 }, createdAt: 1 });
  await store.brandKits.put({ id: 'k', name: 'Pine', colors: ['#17734a'], logoAssetId: null, createdAt: 1 });
  const project = createProject('16:9', 'Tour'); await store.projects.put(project); await store.projects.put({ ...createProject('1:1', 'Old'), trashedAt: 1 });
  await store.exports.put({ id: 'e', title: 'Tour', projectId: project.id, assetId: video.id, mimeType: 'video/mp4', durationSec: 4, createdAt: 1 });
  localStorage.setItem('ov.folders', JSON.stringify([{ id: 'f', name: 'Spring', parentId: null, createdAt: 1 }]));
  return ['projects/f', 'brand/new', 'brand/k', 'glossary/terms', 'watch/e', 'avatars?new=1', 'avatars?new=video', 'avatars?new=generate', 'settings?stage=voice', `translate?project=${project.id}`, `studio/${project.id}`];
}

test.each([['with nothing saved', false], ['with something saved', true]])('every page opens, and its links lead somewhere, %s', async (_, full) => {
  const deeper = full ? await fill() : []; await start();
  for (const path of [...features.map((f) => f.page), ...deeper]) {
    await visit(path);
    expect(document.body.textContent, path).not.toMatch(/This page (stopped working|does not exist)/); expect(document.title, path).not.toBe('');
    if (!path.startsWith('studio') && path !== 'watch') expect(document.querySelectorAll('main h1').length, `main headings on ${path}`).toBe(1);
    for (const a of document.querySelectorAll('a[href^="#"]')) { const page = /^#\/([\w-]+)/.exec(a.getAttribute('href')!)?.[1]; expect([...features.map((f) => f.page), 'studio'], `${path}: ${a.outerHTML.slice(0, 200)}`).toContain(page); }
    expect(errors.mock.calls, path).toEqual([]);
  }
}, 60_000);

test('a button without a working part opens a window that says what is missing', async () => {
  const deeper = await fill(); await start(); const seen = new Set<string>();
  for (const path of [...features.map((f) => f.page), ...deeper]) {
    await visit(path);
    for (const button of [...document.querySelectorAll<HTMLButtonElement>('button[data-stub], .stub-banner button')]) {
      const id = button.closest<HTMLElement>('[data-stub]')!.dataset.stub as StubId; if (seen.has(id)) continue; seen.add(id);
      await act(async () => button.click());
      const window = await until(`the window of ${id}`, () => document.querySelector('dialog[open] .stub')); const { title, needs, start: file } = getStub(id);
      for (const text of [title, needs, file]) expect(window.textContent).toContain(text);
      await act(async () => [...window.querySelectorAll('button')].find((b) => b.textContent === 'Close')!.click()); expect(document.querySelector('.stub')).toBeNull();
    }
  }
  // The rest are inside menus and panels. The stub list has its own check that every id is used.
  expect(seen.size).toBeGreaterThan(20);
}, 60_000);

test('what a stub offers instead leads to a page', () => {
  const pages = features.map((f) => f.page);
  for (const id of Object.keys(stubs) as StubId[]) { const { instead } = getStub(id); if (instead) expect(pages, id).toContain(/^#\/([\w-]+)/.exec(instead.href)?.[1]); }
});

test('a project moved to the trash from the studio can be restored at its own address', async () => {
  const project = createProject('16:9', 'Tour'); await store.projects.put(project); await start(); await visit(`studio/${project.id}`);
  const press = async (name: string) => { const b = await until(`button ${name}`, () => [...document.querySelectorAll('button')].find((e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim() === name)); await act(async () => b.click()); };
  await press('Project menu'); await press('Move to trash'); await until('the question', () => document.querySelector('dialog[open] .btn-danger')); expect((await store.projects.get(project.id))!.trashedAt).toBeFalsy();
  await act(async () => document.querySelector<HTMLButtonElement>('dialog[open] .btn-danger')!.click());
  await until('the projects page', () => location.hash === '#/projects'); expect((await store.projects.get(project.id))!.trashedAt).toBeTruthy();
  await act(async () => { location.hash = `#/studio/${project.id}`; }); await press('Restore and open');
  await until('the studio', () => document.querySelector('.ed-text')); expect((await store.projects.get(project.id))!.trashedAt).toBeFalsy();
});
