/**
 * Templates a user saves from their own projects. Each is a project file (words, layout and media) kept in a
 * database of its own, so nothing that tidies up project media can touch it. No face or voice recording is kept:
 * only which avatar each scene used, and that is put back if the avatar is still there.
 */
import type { Aspect, Project } from '@openheygen/contracts';
import { openStore, type StudioStore } from '@openheygen/studio-core';
import { exportProject, importProject } from '../projects/project-file.ts';

export interface OwnTemplate { id: string; name: string; aspect: Aspect; avatarIds: Array<string | null>; brandKitId: string | null; createdAt: number }

let open: Promise<StudioStore> | undefined;
const shelf = () => open ??= openStore('ov-templates');

export async function listTemplates(): Promise<OwnTemplate[]> {
  const all = await (await shelf()).assets.list();
  return all.flatMap((a) => { try { return [{ ...JSON.parse(a.name) as Omit<OwnTemplate, 'id' | 'createdAt'>, id: a.id, createdAt: a.createdAt }]; } catch { return []; } }).sort((a, b) => b.createdAt - a.createdAt);
}
export async function saveTemplate(store: StudioStore, project: Project, name: string): Promise<void> {
  const bare: Project = { ...project, title: name, notes: [], scenes: project.scenes.map((s) => ({ ...s, avatarId: null, audioAssetId: null, take: null })) };
  const meta = { name, aspect: project.aspect, avatarIds: project.scenes.map((s) => s.avatarId), brandKitId: project.brandKitId };
  await (await shelf()).assets.put({ id: crypto.randomUUID(), kind: 'video', name: JSON.stringify(meta), blob: await exportProject(store, bare), createdAt: Date.now() });
}
export async function useTemplate(store: StudioStore, template: OwnTemplate): Promise<Project> {
  const saved = await (await shelf()).assets.get(template.id);
  if (!saved) throw new Error('This template was deleted.');
  const { project } = await importProject(store, await saved.blob.text());
  const avatars = new Set((await store.avatars.list()).map((a) => a.id));
  const kit = template.brandKitId && await store.brandKits.get(template.brandKitId);
  const now = Date.now();
  const made: Project = {
    ...project, brandKitId: kit ? kit.id : null, createdAt: now, updatedAt: now,
    scenes: project.scenes.map((s, i) => { const id = template.avatarIds[i]; return { ...s, avatarId: id && avatars.has(id) ? id : null }; }),
  };
  await store.projects.put(made);
  return made;
}
export async function removeTemplate(id: string): Promise<void> { await (await shelf()).assets.remove(id); }
export async function removeAllTemplates(): Promise<void> { for (const t of await listTemplates()) await removeTemplate(t.id); }
