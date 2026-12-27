/** Video agent: a brief goes in, a storyboard comes out that you can change, and the studio opens with it. */
import type { VoiceChoice } from '@openheygen/contracts';
import { estimateSpeechSeconds, hasConsent } from '@openheygen/studio-core';
import { Button, IconButton, Notice } from '@openheygen/ui-theme';
import { ArrowDown, ArrowRight, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AppPage } from '../modules/frame.tsx';
import { useApp, useCollection } from '../services.tsx';
import { ACCEPT, addToBrief, readFileText } from './agent/files.ts';
import { forgetBrief, planScenes, waitingBrief } from './agent/brief.ts';
import { AvatarPart, BrandPart, ModePart, SettingsPart, VoicePart, type Choices } from './agent/parts.tsx';
import { plural } from './common/format.ts';
import { draftProject, openNew } from './common/projects.ts';
import { titleFrom } from './common/script-text.ts';
import { DataNote } from './common/sources.tsx';
import { messageOf, progressText, useTask } from './common/use-task.ts';
import './agent/agent.css';

const IDEAS: Array<[string, string]> = [
  ['Short lesson', 'Make a short lesson about one topic, with a question at the end. The topic is '], ['Product tour', 'Show how a product works in three steps. The product is '], ['Team update', 'Make a one minute update for my team about '],
  ['Explain a page', 'Explain this text in simple words, one idea per scene: '], ['Welcome video', 'Welcome new people and tell them what to do first. They are joining '],
];
interface Row { id: string; text: string }
const row = (text = ''): Row => ({ id: crypto.randomUUID(), text });

export default function VideoAgent() {
  const app = useApp(); const { store } = app; const source = app.bound('script'); const writes = Boolean(source?.adapter.script); const task = useTask();
  const avatars = useCollection('avatars')?.filter(hasConsent) ?? []; const kits = useCollection('brandKits') ?? [];
  const [given] = useState(waitingBrief); useEffect(forgetBrief, []);
  const [text, setText] = useState(given?.text ?? ''); const [choices, setChoices] = useState<Choices>({ style: 'explainer', seconds: given?.seconds ?? 60, aspect: given?.aspect ?? '16:9' });
  const [avatarId, setAvatarId] = useState(given?.avatarId ?? null); const [voice, setVoice] = useState<VoiceChoice | null>(given?.voice ?? null); const [kitId, setKitId] = useState(given?.brandKitId ?? null);
  const [plan, setPlan] = useState<Row[] | null>(null); const [title, setTitle] = useState('');
  // What gets the focus once the list has changed, so that the keyboard does not lose its place.
  const next = useRef<string | null>(null);
  useEffect(() => { const e = next.current && document.getElementById(next.current); next.current = null; if (e) { e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); } }, [plan]);
  const picker = useRef<HTMLInputElement>(null); const [added, setAdded] = useState(''); const [fileError, setFileError] = useState('');
  const latest = useRef(text); latest.current = text;
  const addFile = async (file: File) => {
    setAdded(''); setFileError('');
    try {
      const words = await readFileText(file);
      const { brief, cut } = addToBrief(latest.current, words); latest.current = brief; setText(brief);
      setAdded(`Added ${file.name} to your idea. Check it before you send.${cut ? ` It was too long: the last ${cut.toLocaleString('en')} characters were left out.` : ''}`);
    } catch (e) { setFileError(messageOf(e)); }
  };
  const avatar = avatars.find((a) => a.id === avatarId); const kit = kits.find((k) => k.id === kitId);
  const change = (rows: Row[], focus: string) => { next.current = focus; setPlan(rows); };

  const make = () => task.run(async (ctx) => {
    const scenes = await planScenes({ text, ...choices }, source, ctx);
    if (!ctx.signal.aborted) { setTitle(titleFrom(text)); change(scenes.map(row), 'ag-plan'); }
  });
  const open = () => task.run(async () => {
    const scripts = (plan ?? []).map((r) => r.text.trim()).filter(Boolean);
    if (!scripts.length) throw new Error('Write something in at least one scene first.');
    await openNew(store, { ...draftProject({ title: title.trim() || titleFrom(scripts[0]!), aspect: choices.aspect, avatarId: avatar?.id ?? null, voice, scripts }), brandKitId: kit?.id ?? null });
  });
  const move = (i: number, by: -1 | 1) => { const rows = [...plan!]; rows.splice(i + by, 0, ...rows.splice(i, 1)); change(rows, plan![i]!.id); };
  const seconds = Math.round(plan?.reduce((n, r) => n + (r.text.trim() ? estimateSpeechSeconds(r.text, voice?.speed) : 0), 0) ?? 0);

  return <AppPage title="What should we make?" name="Video agent" className="ag">
    <p className="ag-under">Describe the video. The agent plans it, you decide.</p>
    <form className="ag-card" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !task.busy) void make(); }}>
      <div className="ag-parts"><AvatarPart avatars={avatars} value={avatar} onChange={setAvatarId} /><VoicePart value={voice} onChange={setVoice} /><BrandPart kits={kits} value={kit} onChange={setKitId} /></div>
      <textarea aria-label="Your idea" maxLength={20_000} placeholder="What is it about, who is it for, and how long should it be?" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
      <div className="ag-foot"><button type="button" className="ag-round ag-grey" aria-label="Add a text file" title="Add a text file" onClick={() => picker.current?.click()}><Plus size={18} aria-hidden="true" /></button>
        <input ref={picker} type="file" accept={ACCEPT} hidden aria-label="Text file for the agent" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void addFile(file); }} /><SettingsPart value={choices} onChange={(patch) => setChoices((c) => ({ ...c, ...patch }))} writes={writes} />
        <ModePart /><button type="submit" className="ag-round ag-send" aria-label="Make the storyboard" title="Make the storyboard" disabled={!text.trim() || task.busy}><ArrowUp size={18} aria-hidden="true" /></button></div>
    </form>
    {added ? <p className="small muted" role="status">{added}</p> : null}{fileError ? <Notice tone="danger">{fileError}</Notice> : null}
    {task.busy ? <div className="ag-busy"><span role="status">{progressText(task.progress, 'Working on it')}</span><Button variant="quiet" onClick={task.cancel}>Cancel</Button></div> : null}
    {task.error ? <Notice tone="danger">{task.error}</Notice> : null}{task.warning ? <Notice tone="warn">{task.warning}</Notice> : null}
    {plan ? null : <div className="ag-ideas" role="group" aria-label="Ideas to start from">{IDEAS.map(([name, idea]) => <button key={name} type="button" onClick={() => { setText(idea); document.querySelector<HTMLTextAreaElement>('.ag-card textarea')?.focus(); }}>{name}</button>)}</div>}
    <div className="ag-note">{writes ? <><DataNote stage="script" /><p className="small muted">The cost is not known before it runs, because script sources do not report a price.</p></>
      : <p className="small muted">Without a script source your own words are divided into scenes here, and nothing is sent. <a href="#/settings?stage=script">Choose a script source</a> to have the scenes written for you.</p>}
      {plan ? <p className="small muted">Sending again replaces the storyboard below, including your changes.</p> : null}</div>
    {plan ? <section className="ag-plan" aria-labelledby="ag-plan">
      <header><h2 id="ag-plan" tabIndex={-1}>Storyboard</h2><span>{plural(plan.length, 'scene')}{seconds ? `, about ${plural(seconds, 'second')}` : ''}</span></header>
      <label className="field"><span>Title</span><input className="input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <ol>{plan.map((r, i) => <li key={r.id}><div><b>Scene {i + 1}</b>
        <IconButton label={`Move scene ${i + 1} up`} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={16} aria-hidden="true" /></IconButton><IconButton label={`Move scene ${i + 1} down`} disabled={i === plan.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16} aria-hidden="true" /></IconButton>
        <IconButton label={`Remove scene ${i + 1}`} disabled={plan.length === 1} onClick={() => change(plan.filter((x) => x !== r), (plan[i + 1] ?? plan[i - 1])!.id)}><Trash2 size={16} aria-hidden="true" /></IconButton></div>
        <textarea id={r.id} className="input" rows={3} maxLength={20_000} aria-label={`Script of scene ${i + 1}`} value={r.text} onChange={(e) => setPlan(plan.map((x) => (x === r ? { ...r, text: e.target.value } : x)))} /></li>)}</ol>
      <footer><Button onClick={() => { const added = row(); change([...plan, added], added.id); }}><Plus size={16} aria-hidden="true" />Add a scene</Button><Button variant="primary" disabled={task.busy} onClick={() => void open()}>Open in the studio<ArrowRight size={16} aria-hidden="true" /></Button></footer>
    </section> : null}
  </AppPage>;
}
