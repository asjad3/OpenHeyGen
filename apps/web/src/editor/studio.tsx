/** The studio: opens one project and lays out the script, canvas, tools and scenes around it. */
import type { Scene } from '@openheygen/contracts';
import { BRAND, Button, EmptyState, IconButton, Notice } from '@openheygen/ui-theme';
import { buildTimeline } from '@openheygen/studio-core';
import { FileQuestion, TriangleAlert, X } from 'lucide-react';
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Loading } from '../pages/common/ui.tsx';
import { duplicateProject, openNew } from '../pages/common/projects.ts';
import { messageOf } from '../pages/common/use-task.ts';
import { go, useRoute } from '../router.ts';
import { useApp, useCollection } from '../services.tsx';
import { EditorContext, findProblems, providerFor, resolutionFor, useEditor, type Editor, type View } from './context.tsx';
import { useFrameImages, useLiveProject } from './frames.tsx';
import { useGenerator } from './generator.tsx';
import { GenerateModal } from './generate-modal.tsx';
import { Player } from './player.ts';
import { ScriptPanel } from './script-panel.tsx';
import { stopSound } from './sound.ts';
import { Stage } from './stage.tsx';
import { openProject, type EditorState } from './state.ts';
import { Strip } from './strip.tsx';
import { tools, type ToolId } from './tools.ts';
import { TopBar } from './topbar.tsx';
import './editor.css';

type Opened = { kind: 'loading' } | { kind: 'missing' } | { kind: 'failed'; message: string } | { kind: 'open'; state: EditorState };

export default function Studio() {
  const { id } = useRoute(); const { store } = useApp(); const [opened, setOpened] = useState<Opened>({ kind: 'loading' });
  useEffect(() => {
    let live = true; let detach: (() => void) | undefined;
    setOpened({ kind: 'loading' });
    openProject(store, id ?? '').then((state) => {
      if (!live) return;
      if (state) detach = state.attach();
      setOpened(state ? { kind: 'open', state } : { kind: 'missing' });
    }, (e: unknown) => { if (live) setOpened({ kind: 'failed', message: messageOf(e) }); });
    return () => { live = false; detach?.(); stopSound(); };
  }, [store, id]);

  if (opened.kind === 'loading') return <Loading label="Opening the project" />;
  if (opened.kind === 'open') return <Workspace key={opened.state.getSnapshot().project.id} state={opened.state} />;
  return <main className="ed-missing"><EmptyState icon={<FileQuestion />} title={opened.kind === 'missing' ? 'This project is not in this browser' : 'This project could not be opened'} action={<Button variant="primary" onClick={() => go('projects')}>See your projects</Button>}>
    {opened.kind === 'missing' ? 'It may have been deleted, or it was made in another browser or on another device. Projects are saved only where you make them.' : opened.message}</EmptyState></main>;
}

function Workspace({ state }: { state: EditorState }) {
  const app = useApp(); const { store, toast } = app;
  const snap = useSyncExternalStore(state.subscribe, state.getSnapshot); const { project } = snap;
  const avatarList = useCollection('avatars'); const avatars = useMemo(() => avatarList ?? [], [avatarList]); const kits = useCollection('brandKits');
  const [tool, setTool] = useState<ToolId | null>(null); const [view, setView] = useState<View>('script'); const [generating, setGenerating] = useState(false);
  const live = useLiveProject(project); const images = useFrameImages(store, live, avatars);
  const timeline = useMemo(() => buildTimeline(live), [live]);
  const player = useRef<Player>(null);
  player.current ??= new Player(store, live, snap.sceneId, (id) => state.select(id), (e) => toast(messageOf(e)));
  const p = player.current;
  useEffect(() => { p.sync(live, snap.sceneId); }, [p, live, snap.sceneId]);
  useEffect(() => () => p.destroy(), [p]);
  useEffect(() => { document.title = `${project.title || 'Untitled video'} - ${BRAND.name}`; }, [project.title]);

  const sceneIndex = Math.max(0, project.scenes.findIndex((s) => s.id === snap.sceneId)); const scene = project.scenes[sceneIndex]!;
  const face = app.bound('talking-photo'); const voiceFor = (s: Scene) => providerFor(app, s.voice?.providerId, 'voice');
  const openTool = (id: ToolId | null) => { setTool(id); if (id) setView('tools'); };
  const editor: Editor = {
    state, snap, player: p, project, live, timeline, scene, sceneIndex, avatars, images, face, voiceFor, tool, openTool, view, setView,
    element: scene.elements.find((e) => e.id === snap.elementId) ?? null, resolution: resolutionFor(app, face),
    brandColors: kits?.find((k) => k.id === project.brandKitId)?.colors ?? [],
    problems: useMemo(() => findProblems(project, avatarList, voiceFor, face), [project.scenes, avatarList, app.settings, app.credentialsFor]),
    fix: ({ code }, sceneId) => {
      if (code === 'no-consent') { go('avatars'); return; }
      if (code === 'no-voice-provider' || code === 'no-animation-provider') { go(`settings?stage=${code === 'no-voice-provider' ? 'voice' : 'talking-photo'}`); return; }
      state.select(sceneId);
      if (code === 'no-audio-consent') {
        setView('script');
        requestAnimationFrame(() => document.getElementById(`ed-audio-fix-${sceneId}`)?.click());
        return;
      }
      if (code !== 'no-script') { openTool('avatar'); return; }
      setView('script'); requestAnimationFrame(() => document.getElementById(`ed-script-${sceneId}`)?.focus());
    },
  };
  const generator = useGenerator(editor);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement; if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      const typing = target.isContentEditable || /^(TEXTAREA|SELECT)$/.test(target.tagName) || (target instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'color', 'file'].includes(target.type));
      // One history for the whole project, also while typing: the browser's own undo would miss changes made elsewhere.
      // Search and prompt boxes are not part of the project, so they keep the browser's undo.
      if (!target.closest('[data-own-undo]') && (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) state.redo(); else state.undo(); return; }
      // Buttons keep the space key for pressing them, except boxes on the canvas.
      if (e.key === ' ' && !typing && !target.closest('button, a, input, label, [popover]')) { e.preventDefault(); p.toggle(); }
    };
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey);
  }, [state, p]);

  return <EditorContext value={editor}><div className="ed" data-view={view}>
    <TopBar generator={generator} onGenerate={() => setGenerating(true)} />
    {snap.conflict ? <ConflictBar /> : null}
    <nav className="ed-views" aria-label="Studio sections">{([['script', 'Script'], ['canvas', 'Canvas'], ['tools', 'Tools']] as const).map(([v, label]) =>
      <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); if (v === 'tools' && !tool) setTool('avatar'); }}>{label}</button>)}</nav>
    <div className="ed-body">
      <ScriptPanel />
      <main className="ed-centre"><Stage /><Strip /></main>
      <Tools />
    </div>
    <GenerateModal open={generating} onClose={() => setGenerating(false)} generator={generator} />
  </div></EditorContext>;
}

function Tools() {
  const { tool, openTool } = useEditor(); const active = tools.find((t) => t.id === tool);
  return <aside className="ed-tools" aria-label="Tools">
    {active ? <section className="ed-panel card" aria-label={active.label}>
      <div className="ed-panel-head"><h2>{active.label}</h2><IconButton label={`Close ${active.label}`} onClick={() => openTool(null)}><X size={17} /></IconButton></div>
      <div className="ed-panel-body"><Suspense fallback={<Loading />}><active.Panel /></Suspense></div>
    </section> : null}
    <div className="ed-rail" role="toolbar" aria-label="Tools">{tools.map(({ id, label, icon: Icon }) =>
      <button key={id} type="button" className="ed-rail-btn" aria-label={label} title={label} aria-pressed={id === tool} onClick={() => openTool(id === tool ? null : id)}>
        <Icon size={18} aria-hidden="true" /><span>{label}</span>
      </button>)}</div>
  </aside>;
}

function ConflictBar() {
  const { state, snap, project } = useEditor(); const { store, toast } = useApp(); const { conflict } = snap;
  const attempt = (job: () => Promise<unknown>) => void job().catch((e: unknown) => toast(messageOf(e)));
  return <div className="ed-conflict"><Notice tone="warn" icon={<TriangleAlert size={17} />}><div className="ed-row">
    <p className="ed-grow">{conflict === 'deleted' ? 'This project was deleted somewhere else. Saving is paused.' : 'This project was changed in another tab. Saving is paused so nothing gets overwritten.'}</p>
    {conflict === 'newer' ? <Button onClick={() => attempt(async () => { if (!await state.loadLatest()) throw new Error('The other version could not be opened. Save yours as a copy instead.'); })}>Load the other version</Button> : null}
    <Button onClick={() => attempt(() => openNew(store, duplicateProject(project)))}>Save mine as a copy</Button>
    <Button onClick={() => attempt(() => state.keepMine())}>{conflict === 'deleted' ? 'Keep this project' : 'Replace it with mine'}</Button>
  </div></Notice></div>;
}
