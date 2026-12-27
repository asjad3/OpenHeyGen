import type { StudioStore } from '@openheygen/studio-core';
import { removeAllTemplates } from '../templates/own.ts';

const PREFIX = 'ov.';
export async function wipeAll(store: StudioStore): Promise<void> {
  // Keys go first: if deleting files fails half-way, no secret is left behind.
  for (const area of [localStorage, sessionStorage]) for (const key of Object.keys(area)) if (key.startsWith(PREFIX)) area.removeItem(key);
  for (const collection of [store.projects, store.exports, store.avatars, store.brandKits, store.assets, store.jobs]) for (const { id } of await collection.list()) await collection.remove(id);
  await removeAllTemplates();
}
