import type { Aspect } from '@openheygen/contracts';
import { BRAND, IconButton, Segmented } from '@openheygen/ui-theme';
import { Check, RectangleHorizontal, RectangleVertical, Search, Square, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import './pages.css';

export const ASPECTS: Array<{ value: Aspect; name: string; icon: typeof Square }> = [
  { value: '16:9', name: 'Landscape', icon: RectangleHorizontal }, { value: '9:16', name: 'Portrait', icon: RectangleVertical }, { value: '1:1', name: 'Square', icon: Square },
];
export function AspectPicker({ value, onChange }: { value: Aspect; onChange: (a: Aspect) => void }) {
  return <Segmented label="Video shape" value={value} onChange={onChange} options={ASPECTS.map(({ value: v, name, icon: Icon }) => ({ value: v, title: `${name} ${v}`, label: <Icon size={17} style={{ display: 'block' }} /> }))} />;
}
export function Page({ title, intro, actions, children }: { title: string; intro?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${title} - ${BRAND.name}`; }, [title]);
  return <div className="pg"><header className="pg-head"><div><h1>{title}</h1>{intro ? <p className="muted">{intro}</p> : null}</div>{actions ? <div className="pg-actions">{actions}</div> : null}</header>{children}</div>;
}
export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div className="pg-loading" role="status"><i aria-hidden="true" />{label}</div>;
}
export function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="pg-search"><span className="sr-only">{label}</span><Search size={16} aria-hidden="true" /><input data-own-undo className="input" type="search" placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}
export function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return <label className="pg-select"><span className="sr-only">{label}</span><select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{children}</select></label>;
}
/** Enter or the tick saves, Escape cancels. */
export function RenameForm({ label, value, onSave, onCancel }: { label: string; value: string; onSave: (v: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(value);
  return <form className="pg-rename" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onSave(text.trim()); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onCancel(); } }}>
    <input className="input" aria-label={label} maxLength={120} autoFocus onFocus={(e) => e.target.select()} value={text} onChange={(e) => setText(e.target.value)} />
    <IconButton type="submit" label="Save name" disabled={!text.trim()}><Check size={16} /></IconButton><IconButton label="Cancel" onClick={onCancel}><X size={16} /></IconButton>
  </form>;
}
