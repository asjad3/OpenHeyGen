import { Button } from '@openheygen/ui-theme';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface Pending { label: string; undo: () => Promise<void>; /** Clean-up once undo is no longer possible. */ finish?: () => Promise<void> }
/** The item is already gone from storage; undo puts it back. */
export function useUndo(): { offer: (p: Pending) => void; /** Ends the current offer and waits for its clean-up. */ settle: () => Promise<void>; bar: ReactNode } {
  const [pending, setPending] = useState<Pending | null>(null);
  const ref = useRef<Pending | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const take = useCallback(() => { clearTimeout(timer.current); const p = ref.current; ref.current = null; setPending(null); return p; }, []);
  const settle = useCallback(async () => { await take()?.finish?.(); }, [take]);
  useEffect(() => () => void settle(), [settle]);
  const offer = useCallback((p: Pending) => { void settle(); ref.current = p; setPending(p); timer.current = setTimeout(() => void settle(), 12_000); }, [settle]);
  return { offer, settle, bar: <div className="pg-undo" role="status">{pending ? <div><span>{pending.label}</span><Button onClick={() => void take()?.undo()}>Undo</Button></div> : null}</div> };
}
