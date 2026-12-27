/** One row for each avatar, with the voice it speaks with in new videos. */
import type { Avatar, Voice, VoiceChoice } from '@openheygen/contracts';
import { hasConsent } from '@openheygen/studio-core';
import { Button, EmptyState, Notice } from '@openheygen/ui-theme';
import { UserRound } from 'lucide-react';
import { useState } from 'react';
import { useApp, useAssetUrl, useCollection } from '../../services.tsx';
import { draftProject, openNew } from '../common/projects.ts';
import { voiceChoice } from '../common/sources.tsx';
import { messageOf } from '../common/use-task.ts';
import { fixVoice, loadFixed } from './fixed.ts';

interface Props { voices: Voice[] | undefined; sourceId: string; onMark?: (v: VoiceChoice) => void }

export function AvatarVoices({ voices, sourceId, onMark }: Props) {
  const list = useCollection('avatars'); const [fixed, setFixed] = useState(loadFixed); const [error, setError] = useState('');
  if (!list) return null;
  const avatars = list.filter(hasConsent);
  if (!avatars.length) return <EmptyState icon={<UserRound />} title="No avatars yet" action={<a className="btn btn-primary" href="#/avatars?new=1">Create an avatar</a>}>Create an avatar first, then give it a voice here.</EmptyState>;
  const set = (id: string, voice: VoiceChoice | null) => { try { setFixed(fixVoice(id, voice)); setError(''); } catch (e) { setError(messageOf(e)); } };
  return <section className="vo-avatars">
    <p className="small muted">A new video made with an avatar uses its voice unless you choose another one. Videos you already have do not change.</p>
    {voices?.length ? null : <p className="small muted"><a href="#/settings?stage=voice">Connect a voice source</a> to choose voices.</p>}
    {error ? <Notice tone="danger">{error}</Notice> : null}
    <ul className="vo-list">{avatars.map((a) => <Row key={a.id} avatar={a} saved={fixed[a.id] ?? null} voices={voices ?? []} sourceId={sourceId} onSet={(v) => set(a.id, v)} onMark={onMark} />)}</ul>
  </section>;
}

function Row({ avatar, saved, voices, sourceId, onSet, onMark }: { avatar: Avatar; saved: VoiceChoice | null; voices: Voice[]; sourceId: string; onSet: (v: VoiceChoice | null) => void; onMark: Props['onMark'] }) {
  const { store, toast } = useApp(); const face = useAssetUrl(avatar.photoAssetId);
  const here = saved?.providerId === sourceId && voices.some((v) => v.id === saved.voiceId);
  const value = !saved ? '' : here ? saved.voiceId : 'kept';
  return <li className="vo-avatar">
    {face ? <img src={face} alt="" /> : <span aria-hidden="true" />}<b>{avatar.name}</b>
    <select className="input" aria-label={`Voice of ${avatar.name}`} value={value} onChange={(e) => { const v = voices.find((x) => x.id === e.target.value); onSet(v ? voiceChoice(sourceId, v) : null); }}>
      <option value="">No fixed voice</option>
      {value === 'kept' ? <option value="kept" disabled>{saved!.name} (not in the current source)</option> : null}
      {voices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
    </select>
    {onMark ? <Button disabled={!saved} aria-label={`Choose the voice of ${avatar.name}`} onClick={() => onMark(saved!)}>Choose</Button>
      : <Button aria-label={`New video with ${avatar.name}`} onClick={() => void openNew(store, draftProject({ title: `Video with ${avatar.name}`, avatarId: avatar.id })).catch((e: unknown) => toast(messageOf(e)))}>New video</Button>}
  </li>;
}
