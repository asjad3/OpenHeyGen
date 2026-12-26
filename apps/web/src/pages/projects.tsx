import type { Project } from '@openheygen/contracts';
import { Button, EmptyState, IconButton, Notice } from '@openheygen/ui-theme';
import { Clapperboard, Copy, FileDown, FileUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useApp, useCollection } from '../services.tsx';
import { download, fileName, plural } from './common/format.ts';
import { ProjectCard } from './common/project-card.tsx';
import { draftProject, duplicateProject, openNew, projectAssetIds, removeUnusedAssets } from './common/projects.ts';
import { Loading, Page, RenameForm, SearchBox, Select } from './common/ui.tsx';
import { useUndo } from './common/undo.tsx';
import { useTask } from './common/use-task.ts';
import { exportProject, importProject, MAX_FILE_BYTES } from './projects/project-file.ts';

type Sort = 'edited' | 'created' | 'title';
const SORTS: Record<Sort, (a: Project, b: Project) => number> = {
  edited: (a, b) => b.updatedAt - a.updatedAt, created: (a, b) => b.createdAt - a.createdAt, title: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }),
};
export default function Projects() {
  const { store, toast } = useApp();
  const projects = useCollection('projects');
  const [query, setQuery] = useState(''); const [sort, setSort] = useState<Sort>('edited'); const [renaming, setRenaming] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<string[]>([]);
  const task = useTask(); const undo = useUndo();
  const shown = projects?.filter((p) => p.title.toLowerCase().includes(query.trim().toLowerCase())).sort(SORTS[sort]);

  const remove = (p: Project) => task.run(async () => {
    // The last clean-up must run while this project still counts as a user of any shared media.
    await undo.settle();
    await store.projects.remove(p.id);
    undo.offer({ label: `Deleted "${p.title}"`, undo: () => store.projects.put(p), finish: () => removeUnusedAssets(store, projectAssetIds(p)) });
  });
  const rename = (p: Project, title: string) => task.run(async () => { await store.projects.put({ ...p, title, updatedAt: Date.now() }); setRenaming(null); });
  const save = (p: Project) => task.run(async () => download(await exportProject(store, p), fileName(p.title, 'json')));
  const load = (file: File | undefined) => { if (file) void task.run(async () => {
    if (file.size > MAX_FILE_BYTES) throw new Error('This file is over 350 MB, which is more than a browser can open.');
    const { project, unconfirmed: people } = await importProject(store, await file.text());
    setUnconfirmed(people.map((a) => a.name)); toast(`Imported "${project.title}"`);
  }); };

  return <Page title="Projects" actions={<>
    <label className={`btn pg-file ${task.busy ? 'pg-off' : ''}`}><FileUp size={17} />Import<input type="file" className="sr-only" accept=".json,application/json" disabled={task.busy} onChange={(e) => { load(e.target.files?.[0]); e.target.value = ''; }} /></label>
    <Button variant="primary" onClick={() => void task.run(() => openNew(store, draftProject({})))}><Plus size={17} />New project</Button></>}>
    {task.error ? <Notice tone="danger">{task.error}</Notice> : null}
    {unconfirmed.length ? <Notice tone="warn">The imported file has {plural(unconfirmed.length, 'avatar')} ({unconfirmed.join(', ')}). Confirm that you may use {unconfirmed.length === 1 ? 'this photo' : 'these photos'} before animating. <a href="#/avatars">Go to avatars</a></Notice> : null}
    {!projects || !shown ? <Loading /> : !projects.length ? <EmptyState icon={<Clapperboard />} title="No projects yet">Start a new project, or import a project file. Projects are saved in this browser only, so export the ones you want to keep safe.</EmptyState> : <>
      <div className="pg-bar"><SearchBox label="Search projects" value={query} onChange={setQuery} />
        <Select label="Sort by" value={sort} onChange={(v) => setSort(v as Sort)}><option value="edited">Last edited</option><option value="created">Newest</option><option value="title">Name</option></Select>
        {task.busy ? <Loading label="Working" /> : null}</div>
      {shown.length ? <ul className="pg-grid">{shown.map((p) => <ProjectCard key={p.id} project={p} title={renaming === p.id ? <RenameForm label="Project name" value={p.title} onSave={(t) => void rename(p, t)} onCancel={() => setRenaming(null)} /> : undefined}>
        <div className="pg-tools">
          <IconButton label={`Rename ${p.title}`} onClick={() => setRenaming(p.id)}><Pencil size={16} /></IconButton>
          <IconButton label={`Duplicate ${p.title}`} disabled={task.busy} onClick={() => void task.run(() => store.projects.put(duplicateProject(p)))}><Copy size={16} /></IconButton>
          <IconButton label={`Export ${p.title}`} disabled={task.busy} onClick={() => void save(p)}><FileDown size={16} /></IconButton>
          <IconButton label={`Delete ${p.title}`} disabled={task.busy} onClick={() => void remove(p)}><Trash2 size={16} /></IconButton>
        </div></ProjectCard>)}</ul> : <EmptyState title="No projects match">Try a different name.</EmptyState>}
    </>}
    {undo.bar}
  </Page>;
}
