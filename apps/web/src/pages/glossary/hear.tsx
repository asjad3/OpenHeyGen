/** Hearing how a term will sound, with a voice from the chosen source. */
import type { Voice } from '@openheygen/contracts';
import { IconButton, Notice } from '@openheygen/ui-theme';
import { Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { playSound, stopSound, usePlaying } from '../../editor/sound.ts';
import { money } from '../common/format.ts';
import { DataNote, SetupNotice, useVoices } from '../common/sources.tsx';
import { messageOf, useTask } from '../common/use-task.ts';
import { sayInPhrase } from './say.ts';

/** Kept until the page is reloaded, so the same words in the same voice are never paid for twice. */
const made = new Map<string, Blob>();

export function useHearing() {
  const { source, voices, error } = useVoices(); const [voiceId, setVoiceId] = useState('');
  const voice: Voice | undefined = voices?.find((v) => v.id === voiceId) ?? voices?.[0];
  return { source, voices, voice, error, setVoiceId };
}
export type Hearing = ReturnType<typeof useHearing>;

function HearButton({ text, label, hearing }: { text: string; label: string; hearing: Hearing }) {
  const { source, voice } = hearing; const stage = source?.adapter.voice; const task = useTask();
  const key = JSON.stringify(['glossary', source?.adapter.manifest.id, source?.credentials.baseUrl, voice?.id, text]);
  const playing = usePlaying(key);
  if (!source || !stage || !voice) return null;
  const cost = money(stage.estimate({ text, voiceId: voice.id, speed: 1 }));
  const press = () => {
    if (playing) { stopSound(); return; }
    if (task.busy) { task.cancel(); return; }
    void task.run(async (ctx) => {
      const sound = made.get(key) ?? (await stage.speak({ text, voiceId: voice.id, speed: 1 }, { credentials: source.credentials, ...ctx })).audio;
      made.set(key, sound);
      await playSound(key, sound).catch((e: unknown) => { throw new Error(messageOf(e)); });
    });
  };
  return <>
    <IconButton label={playing ? 'Stop' : task.busy ? 'Making the sample. Press to cancel' : label} title={made.has(key) ? `${label}. Already made, no extra cost.` : `${label}. Sends ${text.length} characters. Cost: ${cost}`} onClick={press}>{playing ? <Pause size={14} /> : task.busy ? <i className="pg-spin" /> : <Play size={14} />}</IconButton>
    {task.error ? <Notice tone="danger">{task.error}</Notice> : null}
  </>;
}

export function HearWord({ say, hearing }: { say: string; hearing: Hearing }) { return <HearButton text={say} label={`Hear ${say}`} hearing={hearing} />; }

export function HearPhrase({ term, say, hearing }: { term: string; say: string; hearing: Hearing }) {
  const [text, setText] = useState(`This is how we say "${term}"`);
  const spoken = sayInPhrase(text, term, say);
  const { voices, voice, source, error, setVoiceId } = hearing; const stage = source?.adapter.voice;
  return <div className="gd-phrase"><span>Hear it in a phrase</span>
    <div><input className="input" aria-label="Phrase to hear" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
      {voices?.length ? <select className="input" aria-label="Voice for the sample" value={voice?.id ?? ''} onChange={(e) => setVoiceId(e.target.value)}>{voices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select> : null}
      {spoken ? <HearButton text={spoken} label="Hear the phrase" hearing={hearing} /> : null}</div>
    <SetupNotice stage="voice" purpose="Hearing a term" />
    {error ? <Notice tone="danger">{error}</Notice> : null}
    {stage && voice && spoken ? <><p className="small muted">Cost of this sample: {money(stage.estimate({ text: spoken, voiceId: voice.id, speed: 1 })).replace(/\.$/, '')}.</p><DataNote stage="voice" /></> : null}
  </div>;
}
