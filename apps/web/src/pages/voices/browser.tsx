import type { Voice, VoiceChoice } from '@openheygen/contracts';
import { Button, EmptyState, Notice } from '@openheygen/ui-theme';
import { AudioLines, Cable, Check, ChevronDown, Clapperboard, Copy, Heart, Mic, Pause, Play, Plus, RefreshCw, SlidersHorizontal, UserRound, WandSparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp, useProjects } from '../../services.tsx';
import { StubButton, useStub } from '../../stubs/ui.tsx';
import { Pop } from '../avatars/pop.tsx';
import { PillTabs } from '../avatars/sheet.tsx';
import { CardMenu } from '../common/card-menu.tsx';
import { money, plural } from '../common/format.ts';
import { draftProject, openNew } from '../common/projects.ts';
import { DataNote, SetupNotice, useVoices, voiceChoice } from '../common/sources.tsx';
import { Loading, SearchBox } from '../common/ui.tsx';
import { messageOf } from '../common/use-task.ts';
import { AvatarVoices } from './avatar-tab.tsx';
import { usePreview } from './preview.ts';
import { loadLiked, saveLiked, speech, unique } from './tags.ts';
import './voices.css';

const PAGE = 60; const RECENT = 3; const SAMPLE = 'Hello. This is how I sound when I read your script.';
type Tab = 'avatar' | 'mine' | 'library';
/** Voices of the chosen source. With onMark a row can be selected, without it a row starts a new video. */
export function VoiceBrowser({ marked, onMark }: { marked?: VoiceChoice | null; onMark?: (v: VoiceChoice) => void }) {
  const { store, toast } = useApp(); const stub = useStub(); const projects = useProjects();
  const { source, voices, loading, error, reload } = useVoices(); const preview = usePreview();
  const [tab, setTab] = useState<Tab>('library'); const [query, setQuery] = useState(''); const [language, setLanguage] = useState(''); const [accent, setAccent] = useState('');
  const [genders, setGenders] = useState<string[]>([]); const [freeOnly, setFreeOnly] = useState(false); const [limit, setLimit] = useState(PAGE); const [liked, setLiked] = useState(loadLiked);
  useEffect(() => setLimit(PAGE), [tab, query, language, accent, genders, freeOnly]);
  const id = source?.adapter.manifest.id ?? ''; const stage = source?.adapter.voice; const text = query.trim().toLowerCase();
  const cost = (v: Voice) => stage?.estimate({ text: SAMPLE, voiceId: v.id, speed: 1 }) ?? { usd: null, note: 'not known' };
  const free = (v: Voice) => Boolean(v.previewUrl) || cost(v).usd === 0;
  const all = voices ?? []; const key = (v: Voice) => `${id}:${v.id}`;
  const matches = (v: Voice) => { const s = speech(v); return (!language || s.language === language) && (!accent || s.accent === accent) && (!genders.length || genders.includes(v.gender ?? '')) && (!freeOnly || free(v)) && (!text || [v.name, v.description, v.language, v.gender].some((x) => x?.toLowerCase().includes(text))); };
  const shown = all.filter((v) => matches(v) && (tab !== 'mine' || liked.includes(key(v))));
  const recent = useMemo(() => {
    const used = [...projects ?? []].sort((a, b) => b.updatedAt - a.updatedAt).flatMap((p) => p.scenes.flatMap((s) => (s.voice?.providerId === id ? [s.voice.voiceId] : [])));
    return [...new Set(used)].flatMap((v) => voices?.find((x) => x.id === v) ?? []).slice(0, RECENT);
  }, [projects, voices, id]);
  const paid = all.find((v) => !v.previewUrl); const filters = genders.length + (freeOnly ? 1 : 0);
  const play = (v: Voice) => void preview.toggle(v.id, async (ctx) => {
    if (v.previewUrl) return v.previewUrl;
    if (!source || !stage) throw new Error('Choose a voice source first.');
    return (await stage.speak({ text: SAMPLE, voiceId: v.id, speed: 1 }, { credentials: source.credentials, ...ctx })).audio;
  });
  const use = (v: Voice) => void openNew(store, draftProject({ voice: voiceChoice(id, v) })).catch((e: unknown) => toast(messageOf(e)));
  const like = (v: Voice) => { const next = liked.includes(key(v)) ? liked.filter((k) => k !== key(v)) : [...liked, key(v)]; setLiked(next); saveLiked(next); };
  const row = (v: Voice, where: string) => { const s = speech(v); const on = marked?.providerId === id && marked.voiceId === v.id; const playing = preview.playing === v.id; const busy = preview.loading === v.id; const kept = liked.includes(key(v)); const details = [v.description, s.language, v.gender].filter(Boolean).join(', ') || 'No details given';
    const name = <><span className="vo-name"><b>{v.name}</b>{s.accent ? <em>{s.accent}</em> : null}</span><small title={details}>{details}</small></>;
    return <li key={`${where}:${v.id}`} className={on ? 'vo-on' : undefined}>
      <button type="button" className="vo-play" aria-label={playing ? `Stop ${v.name}` : free(v) ? `Play ${v.name}` : `Create and play a sample of ${v.name}`} aria-busy={busy} onClick={() => play(v)}>{playing ? <Pause size={14} fill="currentColor" aria-hidden="true" /> : busy ? <i className="pg-spin" /> : <Play size={14} fill="currentColor" aria-hidden="true" />}</button>
      {onMark ? <button type="button" className="vo-text" aria-pressed={on} onClick={() => onMark({ ...voiceChoice(id, v), ...(marked ? { speed: marked.speed, volume: marked.volume } : {}) })}>{name}</button> : <div className="vo-text">{name}</div>}
      {on ? <Check size={16} className="vo-tick" aria-hidden="true" /> : null}
      <span className={`vo-cost ${free(v) ? 'vo-free' : ''}`} title={v.previewUrl ? 'A ready-made sample' : money(cost(v))}>{free(v) ? 'Free sample' : 'Paid sample'}</span>
      {onMark ? null : <button type="button" className="ppl-pill vo-use" aria-label={`Use ${v.name} in a new video`} onClick={() => use(v)}>Use</button>}
      <button type="button" className="vo-like" aria-pressed={kept} aria-label={kept ? `Remove ${v.name} from my voices` : `Keep ${v.name} in my voices`} title={kept ? 'Remove from my voices' : 'Keep in my voices'} onClick={() => like(v)}><Heart size={16} fill={kept ? 'currentColor' : 'none'} aria-hidden="true" /></button>
      <CardMenu name={v.name} className="vo-more" actions={[
        ...(onMark ? [] : [{ label: 'New video', icon: Clapperboard, onSelect: () => use(v) }]),
        { label: 'Speak it myself', icon: Mic, onSelect: () => stub('speech-to-speech') },
      ]} />
    </li>; };

  return <div className="vo">
    <div className="ppl-bar"><PillTabs label="Voices" value={tab} onChange={setTab} options={[{ value: 'avatar', label: 'Avatar voices' }, { value: 'mine', label: 'My voices' }, { value: 'library', label: 'Library' }]} />
      <SearchBox label="Search voices" value={query} onChange={setQuery} />
      <Pop label="New voice" className="ppl-pill" trigger={<><Plus size={16} aria-hidden="true" />New voice</>}>{() => <div className="ppl-menu">
        <StubButton stub="voice-clone"><Copy size={18} aria-hidden="true" />Clone a voice</StubButton><StubButton stub="voice-design"><WandSparkles size={18} aria-hidden="true" />Design a voice</StubButton>
        <a href="#/settings?stage=voice"><Cable size={18} aria-hidden="true" />Connect a source</a></div>}</Pop></div>
    <SetupNotice stage="voice" purpose="Listing voices" />
    {error ? <Notice tone="danger">{error} <a href="#/settings?stage=voice">Check AI sources</a></Notice> : null}
    {preview.error ? <Notice tone="danger">{preview.error}</Notice> : null}
    {tab === 'avatar' ? <AvatarVoices voices={voices} sourceId={id} onMark={onMark} />
      : !source ? <EmptyState icon={<AudioLines />} title="No voices to show yet" action={<a className="btn btn-primary" href="#/settings?stage=voice">Set up a voice source</a>}>Voices come from a program on your computer or from a service where you have an account. Pick one, test the connection, then come back.</EmptyState>
      : loading ? <Loading label="Getting the voice list" /> : !voices ? <div><Button onClick={reload}><RefreshCw size={16} />Try again</Button></div> : !all.length ? <EmptyState icon={<AudioLines />} title="This source has no voices" action={<Button onClick={reload}><RefreshCw size={16} />Refresh list</Button>}>Add a voice at {source.adapter.manifest.name}, then refresh the list.</EmptyState> : <>
        {tab === 'library' ? <section className="vo-top"><header><div><h2>{recent.length ? 'Used before' : 'Top matches'}</h2><p>{recent.length ? 'Voices from your projects, newest first.' : 'Voices you use will be listed here first.'}</p></div>
          <StubButton stub="voice-match" className="vo-link"><UserRound size={14} aria-hidden="true" />Match an avatar</StubButton><button type="button" className="vo-link" onClick={reload}><RefreshCw size={14} aria-hidden="true" />Refresh</button></header>
          {recent.length ? <ul className="vo-list">{recent.map((v) => row(v, 'recent'))}</ul> : null}</section> : null}
        {paid && stage ? <div className="vo-note"><p>Some voices have no ready-made preview. Playing one creates a short sample. Cost per sample: {money(cost(paid)).replace(/\.$/, '')}.</p><DataNote stage="voice" /></div> : null}
        <div className="vo-filters"><span aria-live="polite">{plural(shown.length, 'voice')}</span>
          <Choices label="Language" all="All languages" value={language} options={unique(all.map((v) => speech(v).language))} onChange={(v) => { setLanguage(v); setAccent(''); }} />
          <Choices label="Accent" all="All accents" value={accent} options={unique(all.filter((v) => !language || speech(v).language === language).map((v) => speech(v).accent))} onChange={setAccent} />
          <Pop label={`Filters, ${filters} on`} className="ppl-pill" width={300} trigger={<><b className="vo-count">{filters}</b>Filters<SlidersHorizontal size={14} aria-hidden="true" /></>}>{() => <div className="vo-filter"><h3>Filters</h3>
            {unique(all.map((v) => v.gender)).length ? <fieldset><legend>Voice type</legend>{unique(all.map((v) => v.gender)).map((g) => <label key={g}><input type="checkbox" checked={genders.includes(g)} onChange={(e) => setGenders(e.target.checked ? [...genders, g] : genders.filter((x) => x !== g))} />{g[0]!.toUpperCase() + g.slice(1)}</label>)}</fieldset> : null}
            <fieldset><legend>Samples</legend><label><input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} />Free sample only</label></fieldset>
            <StubButton stub="voice-tags" className="btn btn-block">Age, style and use</StubButton></div>}</Pop></div>
        {shown.length ? <ul className="vo-list">{shown.slice(0, limit).map((v) => row(v, 'all'))}</ul>
          : tab === 'mine' && !all.some((v) => liked.includes(key(v))) ? <EmptyState icon={<Heart />} title="No voices kept yet">Press the heart beside a voice in the library to keep it here.</EmptyState> : <EmptyState icon={<AudioLines />} title="No voices match">Change the search or filters.</EmptyState>}
        {shown.length > limit ? <Button className="vo-all" onClick={() => setLimit((l) => l + PAGE)}>Show more</Button> : null}</>}
  </div>;
}
function Choices({ label, all, value, options, onChange }: { label: string; all: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return <Pop label={`${label}: ${value || all}`} className="ppl-pill" width={220} trigger={<><span>{value || all}</span><ChevronDown size={14} aria-hidden="true" /></>}>{(close) => <Search label={label} all={all} value={value} options={options} onPick={(v) => { onChange(v); close(); }} />}</Pop>;
}
function Search({ label, all, value, options, onPick }: { label: string; all: string; value: string; options: string[]; onPick: (v: string) => void }) {
  const [query, setQuery] = useState(''); const found = options.filter((o) => o.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="vo-search"><input type="search" className="input" aria-label={`Search: ${label}`} placeholder="Type to search" value={query} onChange={(e) => setQuery(e.target.value)} />
    <div className="ppl-menu">{['', ...found].map((o) => <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)}>{o || all}{o === value ? <Check size={14} aria-hidden="true" /> : null}</button>)}</div>
    {found.length ? null : <p>{options.length ? 'Nothing found.' : `This source does not say the ${label.toLowerCase()}.`}</p>}</div>;
}
