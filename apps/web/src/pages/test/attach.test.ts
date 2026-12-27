import 'fake-indexeddb/auto';
import { openStore } from '@openheygen/studio-core';
import { expect, test } from 'vitest';
import { draftProject } from '../common/projects.ts';
import { readFiles, withPictures } from '../home/attach.ts';

const file = (name: string, body = 'x') => new File([body], name);

test('documents become script, pictures are kept, and the rest is explained', async () => {
  const added = await readFiles([file('a.md', '# Title\n\nFirst part.\n\nSecond part.'), file('b.PNG'), file('c.pdf'), file('d.txt', '  ')], 0);
  expect(added.script).toBe('First part.\n\nSecond part.');
  expect(added.pictures.map((p) => p.name)).toEqual(['b.PNG']);
  expect(added.problems).toEqual([expect.stringContaining('c.pdf cannot be read'), 'd.txt has no text to read.']);
  expect((await readFiles([file('e.png')], 20)).pictures).toEqual([]);
});

test('each picture goes behind one scene, and extra pictures add scenes with the same avatar', async () => {
  const store = await openStore('attach');
  const project = await withPictures(store, draftProject({ scripts: ['One.'], avatarId: 'a' }), [file('1.png'), file('2.png')]);
  expect(project.scenes.map((s) => [s.script, s.avatarId, s.background.kind, s.layout.mode])).toEqual([['One.', 'a', 'image', 'circle'], ['', 'a', 'image', 'circle']]);
  expect((await store.assets.list()).map((a) => a.name).sort()).toEqual(['1.png', '2.png']);
});
