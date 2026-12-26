/** AI script writing and background/image creation through the user's configured sources. */
import type { ImageElement } from '@openheygen/contracts';
import { createScene } from '@openheygen/studio-core';
import { Button, Field, Notice, Segmented, Slider } from '@openheygen/ui-theme';
import { ImagePlus, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { cleanPicture } from '../../pages/common/photo.ts';
import { DataNote, SetupNotice } from '../../pages/common/sources.tsx';
import { useTask } from '../../pages/common/use-task.ts';
import { useApp } from '../../services.tsx';
import { Section } from '../controls.tsx';
import { pictureBox, useEditor } from '../context.tsx';
import { describeEstimate } from '../generate.ts';

export default function AiPanel() {
  return <>
    <ScriptWriter />
    <ImageCreator />
  </>;
}

function ScriptWriter() {
  const app = useApp();
  const { state, scene } = useEditor();
  const source = app.bound('script');
  const stage = source?.adapter.script;
  const [instruction, setInstruction] = useState('');
  const [seconds, setSeconds] = useState(30);
  const [target, setTarget] = useState<'scene' | 'append'>('scene');
  const task = useTask();

  const write = async () => {
    if (!source || !stage || !instruction.trim()) return;
    const context = target === 'scene' && scene.script.trim()
      ? `Current scene script:\n${scene.script.trim()}\n\nRequest: ${instruction.trim()}`
      : instruction.trim();
    const res = await task.run((ctx) => stage.write({ instruction: context, targetSeconds: seconds }, { credentials: source.credentials, ...ctx }));
    if (!res?.scenes.length) return;
    if (target === 'scene') {
      state.updateScene(scene.id, { script: res.scenes.join(' ') });
      app.toast('Updated the scene script.');
    } else {
      const base = { avatarId: scene.avatarId, voice: scene.voice, background: scene.background, layout: scene.layout };
      state.update((p) => {
        const at = p.scenes.findIndex((s) => s.id === scene.id) + 1;
        const added = res.scenes.map((script) => ({ ...createScene(), ...base, script }));
        return { ...p, scenes: [...p.scenes.slice(0, at), ...added, ...p.scenes.slice(at)] };
      });
      app.toast(`Added ${res.scenes.length} ${res.scenes.length === 1 ? 'scene' : 'scenes'}.`);
    }
  };

  return <Section title="Write script">
    <SetupNotice stage="script" purpose="Writing or rewriting a script" />
    {source && stage ? <>
      <Segmented label="Where to put the script" value={target} onChange={setTarget} options={[
        { value: 'scene', label: 'This scene' },
        { value: 'append', label: 'New scenes' },
      ]} />
      <Field label="What should the presenter say?" help={target === 'scene' && scene.script.trim() ? 'Tip: ask to shorten, clarify or change the tone of the current scene.' : undefined}>
        <textarea data-own-undo className="input" rows={3} placeholder="Explain three new product updates in plain language" value={instruction} onChange={(e) => setInstruction(e.target.value)} />
      </Field>
      <Slider label="Target length" value={seconds} min={10} max={180} step={5} format={(s) => `${s}s`} onChange={setSeconds} />
      <DataNote stage="script" />
      {task.error ? <Notice tone="danger">{task.error}</Notice> : null}
      {task.busy
        ? <Button block onClick={task.cancel}>Writing script. Cancel</Button>
        : <Button variant="primary" block disabled={!instruction.trim()} onClick={() => void write()}><Sparkles size={15} />Write script</Button>}
    </> : null}
  </Section>;
}

function ImageCreator() {
  const app = useApp();
  const { state, project, scene } = useEditor();
  const source = app.bound('image');
  const stage = source?.adapter.image;
  const [prompt, setPrompt] = useState('');
  const [place, setPlace] = useState<'background' | 'layer'>('background');
  const task = useTask();

  const create = async () => {
    if (!source || !stage || !prompt.trim()) return;
    const made = await task.run((ctx) => stage.create({ prompt: prompt.trim(), aspect: project.aspect }, { credentials: source.credentials, ...ctx }));
    if (!made) return;
    const blob = await cleanPicture(made.image).catch(() => made.image);
    const asset = await app.store.addAsset({ kind: 'image', name: prompt.trim().slice(0, 48), blob });
    if (place === 'background') {
      state.updateScene(scene.id, { background: { kind: 'image', assetId: asset.id } });
      app.toast('Set generated picture as scene background.');
    } else {
      const box = pictureBox(project, asset, 0.45);
      const element: ImageElement = { id: crypto.randomUUID(), type: 'image', name: asset.name || 'Generated picture', assetId: asset.id, ...box, from: 0, to: 1 };
      state.addElements(scene.id, [element]);
      app.toast('Added generated picture to the scene.');
    }
  };

  const estimate = stage?.estimate();
  return <Section title="Create picture">
    <SetupNotice stage="image" purpose="Creating a picture" />
    {source && stage && estimate ? <>
      <Segmented label="Where to place the picture" value={place} onChange={setPlace} options={[
        { value: 'background', label: 'Background' },
        { value: 'layer', label: 'Layer' },
      ]} />
      <Field label="Describe the picture">
        <textarea data-own-undo className="input" rows={3} placeholder="Soft daylight studio wall with indoor plants, clean minimal backdrop" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </Field>
      <p className="small muted">Estimated cost: <b>{describeEstimate(estimate)}</b>. {estimate.note}</p>
      <DataNote stage="image" />
      {task.error ? <Notice tone="danger">{task.error}</Notice> : null}
      {task.busy
        ? <Button block onClick={task.cancel}>Creating picture. Cancel</Button>
        : <Button variant="primary" block disabled={!prompt.trim()} onClick={() => void create()}><ImagePlus size={15} />Create picture</Button>}
    </> : null}
  </Section>;
}
