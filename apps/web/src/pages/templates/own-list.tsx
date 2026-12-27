import { Button, IconButton, Modal, Notice } from '@openheygen/ui-theme';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { go } from '../../router.ts';
import { useApp, useProjects } from '../../services.tsx';
import { plural } from '../common/format.ts';
import { ASPECTS } from '../common/ui.tsx';
import { useTask } from '../common/use-task.ts';
import { removeTemplate, saveTemplate, useTemplate, type OwnTemplate } from './own.ts';

export function OwnCard({ template: t, onChange }: { template: OwnTemplate; onChange: () => void }) {
  const { store } = useApp(); const task = useTask(); const [asking, setAsking] = useState(false);
  const use = () => task.run(async () => { go(`studio/${(await useTemplate(store, t)).id}`); });
  return <li><div className="tp-own"><b>{t.name}</b><small>{ASPECTS.find((a) => a.value === t.aspect)?.name}, {plural(t.avatarIds.length, 'scene')}</small>
    {task.error ? <Notice tone="danger">{task.error}</Notice> : null}
    <div><Button variant="primary" aria-label={`Use the template ${t.name}`} disabled={task.busy} onClick={() => void use()}>Use</Button><IconButton label={`Delete the template ${t.name}`} onClick={() => setAsking(true)}><Trash2 size={16} /></IconButton></div></div>
    <Modal title="Delete this template?" open={asking} onClose={() => setAsking(false)} width={420}><p>{t.name} is removed for good. Projects made from it stay.</p>
      <Button block variant="danger" onClick={() => void task.run(async () => { await removeTemplate(t.id); setAsking(false); onChange(); })}>Delete template</Button></Modal></li>;
}

export function NewTemplate({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  return <Modal title="Create template" open={open} onClose={onClose} width={460}>{open ? <Form onSaved={onSaved} /> : null}</Modal>;
}
function Form({ onSaved }: { onSaved: () => void }) {
  const { store, toast } = useApp(); const task = useTask(); const [id, setId] = useState(''); const [name, setName] = useState('');
  const projects = [...useProjects() ?? []].sort((a, b) => b.updatedAt - a.updatedAt); const project = projects.find((p) => p.id === id) ?? projects[0];
  if (!project) return <><p className="muted">A template is made from one of your projects, and you have none yet.</p><a className="btn btn-primary" href="#/avatar">Start a video</a></>;
  return <form className="pg-form" onSubmit={(e) => { e.preventDefault(); void task.run(async () => { await saveTemplate(store, project, name.trim() || project.title); toast('Template saved.'); onSaved(); }); }}>
    <label>Project<select className="input" value={project.id} onChange={(e) => setId(e.target.value)}>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
    <label>Template name<input className="input" maxLength={80} placeholder={project.title} value={name} onChange={(e) => setName(e.target.value)} /></label>
    <p className="small muted">Keeps the scripts, layout, pictures and music. Recordings and generated video are left out. It stays in this browser.</p>
    {task.error ? <Notice tone="danger">{task.error}</Notice> : null}
    <Button type="submit" variant="primary" disabled={task.busy}>Save template</Button>
  </form>;
}
