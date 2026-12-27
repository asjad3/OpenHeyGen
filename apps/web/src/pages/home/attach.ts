/** Files added on the home page: pictures become scene backgrounds, documents become script. */
import type { Project } from '@openheygen/contracts';
import { createScene, type StudioStore } from '@openheygen/studio-core';
import { parseScript } from '../common/script-text.ts';

export const ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.markdown,.srt,.vtt';
export const PICTURE_LIMIT = 20;
const MAX_PICTURE = 20 * 1024 * 1024; const MAX_DOCUMENT = 1024 * 1024;

export const isPicture = (file: File): boolean => /\.(png|jpe?g|webp|gif)$/i.test(file.name);

export interface Added { pictures: File[]; script: string; problems: string[] }
export async function readFiles(files: File[], already: number): Promise<Added> {
  const out: Added = { pictures: [], script: '', problems: [] }; const texts: string[] = [];
  for (const file of files) {
    if (isPicture(file)) {
      if (file.size > MAX_PICTURE) out.problems.push(`${file.name} is over 20 MB.`);
      else if (already + out.pictures.length >= PICTURE_LIMIT) out.problems.push(`${file.name} was left out: ${PICTURE_LIMIT} pictures is the most.`);
      else out.pictures.push(file);
    } else if (/\.(txt|md|markdown|srt|vtt)$/i.test(file.name)) {
      if (file.size > MAX_DOCUMENT) { out.problems.push(`${file.name} is over 1 MB.`); continue; }
      const scenes = parseScript(await file.text(), file.name);
      if (scenes.length) texts.push(scenes.join('\n\n')); else out.problems.push(`${file.name} has no text to read.`);
    } else out.problems.push(`${file.name} cannot be read. Add a picture, or a .txt, .md, .srt or .vtt document. PDF and Word files are not read yet.`);
  }
  out.script = texts.join('\n\n');
  return out;
}

/** Picture n goes behind scene n. More pictures than scenes make new scenes, which still need words. */
export async function withPictures(store: StudioStore, project: Project, pictures: File[]): Promise<Project> {
  if (!pictures.length) return project;
  const scenes = [...project.scenes];
  for (const [i, file] of pictures.entries()) {
    const asset = await store.addAsset({ kind: 'image', name: file.name, blob: file });
    const first = scenes[0]!;
    const scene = scenes[i] ?? { ...createScene(), avatarId: first.avatarId, voice: first.voice };
    // The avatar moves to a corner, so it does not cover the picture.
    scenes[i] = { ...scene, background: { kind: 'image', assetId: asset.id }, layout: { mode: 'circle', radius: 1, x: 0.86, y: 0.8, scale: 0.6 } };
  }
  return { ...project, scenes };
}
