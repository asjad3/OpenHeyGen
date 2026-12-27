import 'fake-indexeddb/auto';
import { openStore } from '@openheygen/studio-core';
import { expect, test } from 'vitest';
import { draftProject, removeUnusedAssets } from '../common/projects.ts';
import { listTemplates, removeAllTemplates, saveTemplate, useTemplate } from '../templates/own.ts';

test('a saved template outlives its project, and makes new projects with the same words and pictures', async () => {
  const store = await openStore('own-templates');
  const picture = await store.addAsset({ kind: 'image', name: 'bg.png', blob: new Blob(['pixels'], { type: 'image/png' }) });
  await store.avatars.put({ id: 'a', name: 'Ada', photoAssetId: 'face', consent: { basis: 'self', attestedAt: 1 }, createdAt: 1 });
  const project = draftProject({ title: 'Weekly', scripts: ['Hello.', 'Bye.'], avatarId: 'a' });
  project.scenes[0]!.background = { kind: 'image', assetId: picture.id };
  await saveTemplate(store, project, 'Weekly update');
  await removeUnusedAssets(store, [picture.id]);

  const [template] = await listTemplates();
  expect(template).toMatchObject({ name: 'Weekly update', aspect: '16:9', avatarIds: ['a', 'a'] });
  const made = await useTemplate(store, template!);
  expect(made.id).not.toBe(project.id);
  expect(made.scenes.map((s) => [s.script, s.avatarId, s.take])).toEqual([['Hello.', 'a', null], ['Bye.', 'a', null]]);
  const background = made.scenes[0]!.background;
  expect(background.kind === 'image' && await (await store.assets.get(background.assetId))!.blob.text()).toBe('pixels');

  await store.avatars.remove('a');
  expect((await useTemplate(store, template!)).scenes[0]!.avatarId).toBeNull();
  expect(await store.avatars.list()).toEqual([]);
  await removeAllTemplates();
  expect(await listTemplates()).toEqual([]);
});
