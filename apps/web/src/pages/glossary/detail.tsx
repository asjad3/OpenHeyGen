import { Button, IconButton } from '@openheygen/ui-theme';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type Ref } from 'react';
import { inItem, useFocusBack, useKeepFocus } from '../common/focus.ts';
import { LANGUAGES } from '../common/languages.ts';
import { line } from '../common/local.ts';
import { HearPhrase, HearWord, useHearing } from './hear.tsx';
import { TERM_LIMIT, type Entry, type Term } from './terms.ts';

type Kind = 'say' | 'translate';
/** The open term, with how to say it and how to translate it. */
export function Detail({ term, ref, onChange, onDelete }: { term: Term; ref: Ref<HTMLElement>; onChange: (t: Term) => void; onDelete: () => void }) {
  const [kind, setKind] = useState<Kind>(!term.say.length && term.translate.length ? 'translate' : 'say'); const [editing, setEditing] = useState<string | null>(null); const add = useRef<HTMLButtonElement>(null); const keep = useKeepFocus(); const hearing = useHearing();
  const list = term[kind]; const one = kind === 'say' ? 'pronunciation' : 'translation';
  const put = (e: Entry) => { onChange({ ...term, [kind]: list.some((x) => x.id === e.id) ? list.map((x) => (x.id === e.id ? e : x)) : [...list, e] }); setEditing(null); };
  const form = (entry?: Entry) => <EntryForm key={entry?.id ?? 'new'} kind={kind} entry={entry} back={() => (entry ? inItem(entry.id) : add.current)} onSave={put} onCancel={() => setEditing(null)} />;
  return <section ref={ref} className="gd" aria-label={term.text}><div className="gd-top"><h2>{term.text}</h2><IconButton label={`Delete ${term.text}`} onClick={onDelete}><Trash2 size={17} /></IconButton></div>
    <div className="gd-tabs" role="group" aria-label="Rules of this term">{([['say', 'Pronunciations'], ['translate', 'Translations']] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={kind === value} onClick={() => { setKind(value); setEditing(null); }}>{label}</button>)}</div>
    {kind === 'translate' ? <label className="pg-check"><input type="checkbox" checked={term.keep} onChange={(e) => onChange({ ...term, keep: e.target.checked })} />Do not translate it, keep it as it is in every language</label> : null}
    {list.map((e) => editing === e.id ? form(e) : <article key={e.id} data-key={e.id} className="gd-entry"><div className="gd-row"><span className="gd-lang">{e.language || 'All languages'}</span><IconButton label={`Edit ${e.text}`} onClick={() => setEditing(e.id)}><Pencil size={15} /></IconButton><IconButton label={`Delete ${e.text}`} onClick={() => { onChange({ ...term, [kind]: list.filter((x) => x.id !== e.id) }); keep(() => add.current); }}><Trash2 size={15} /></IconButton></div>
      <div className="gd-word"><b>{e.text}</b>{kind === 'say' ? <HearWord say={e.text} hearing={hearing} /> : null}</div>
      {kind === 'say' ? <HearPhrase term={term.text} say={e.text} hearing={hearing} /> : null}</article>)}
    {editing === 'new' ? form() : <button ref={add} type="button" className="btn btn-block gd-new" disabled={list.length >= TERM_LIMIT.entries} onClick={() => setEditing('new')}><Plus size={16} aria-hidden="true" />New {one}</button>}
  </section>;
}
function EntryForm({ kind, entry, back, onSave, onCancel }: { kind: Kind; entry?: Entry; back: () => HTMLElement | null; onSave: (e: Entry) => void; onCancel: () => void }) {
  const [text, setText] = useState(entry?.text ?? ''); const [language, setLanguage] = useState(entry?.language ?? ''); const ready = Boolean(line(text, TERM_LIMIT.entry)) && (kind === 'say' || Boolean(language));
  useFocusBack(back);
  // An imported term can name a language that is not in our list.
  const options = language && !LANGUAGES.includes(language) ? [language, ...LANGUAGES] : LANGUAGES;
  return <form className="gd-entry" onSubmit={(e) => { e.preventDefault(); if (ready) onSave({ id: entry?.id ?? crypto.randomUUID(), language, text: line(text, TERM_LIMIT.entry) }); }}>
    <div className="gd-form"><label className="field"><span>Language</span><select className="input" value={language} onChange={(e) => setLanguage(e.target.value)}><option value="">{kind === 'say' ? 'All languages' : 'Choose one'}</option>{options.map((l) => <option key={l}>{l}</option>)}</select></label>
      <label className="field"><span>{kind === 'say' ? 'Write it the way it sounds' : 'Translation'}</span><input className="input" dir="auto" autoFocus maxLength={TERM_LIMIT.entry} value={text} onChange={(e) => setText(e.target.value)} /></label></div>
    <div className="pg-row"><Button type="submit" variant="primary" disabled={!ready}>Save</Button><Button variant="quiet" onClick={onCancel}>Cancel</Button></div></form>;
}
