import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Lang, Product, Selection, SizeKey } from '../lib/types';
import { MAX_CARD_LENGTH, MAX_NOTE_LENGTH, MAX_QTY_PER_ITEM, setQty, unitKey } from '../lib/builder';
import { T, type Dict } from '../lib/i18n';

type Ctx = {
  lang: Lang; rest: string; t: Dict;
  selected: Selection; changeQty: (p: Product, delta: number, size?: SizeKey | null) => void; clearBuilder: () => void;
  wrapId: string; setWrapId: (v: string) => void; note: string; setNote: (v: string) => void; cardText: string; setCardText: (v: string) => void;
};
const C = createContext<Ctx | null>(null);

// The site is a set of static pages, so a normal link reloads the page. To keep the bouquet idea while the visitor browses, it is kept in
// sessionStorage: it lives only in this browser tab, disappears when the tab closes, and is never sent anywhere (Blueprint V3 section 10.3).
const BUILDER_KEY = 'rbn-builder';
type Saved = { selected: Selection; wrapId: string; note: string; cardText: string };
function readSaved(): Saved | null {
  try {
    const raw = sessionStorage.getItem(BUILDER_KEY); if (!raw) return null;
    const v = JSON.parse(raw) as Record<string, unknown>;
    const sel: Selection = {};
    if (v && typeof v.selected === 'object' && v.selected) {
      for (const [k, q] of Object.entries(v.selected as Record<string, unknown>)) {
        if (/^[A-Za-z0-9:_-]{1,60}$/.test(k) && Number.isInteger(q) && (q as number) >= 1 && (q as number) <= MAX_QTY_PER_ITEM) sel[k] = q as number;
      }
    }
    return { selected: sel, wrapId: typeof v.wrapId === 'string' ? v.wrapId.slice(0, 60) : '', note: typeof v.note === 'string' ? v.note.slice(0, MAX_NOTE_LENGTH) : '', cardText: typeof v.cardText === 'string' ? v.cardText.slice(0, MAX_CARD_LENGTH) : '' };
  } catch { return null; }
}

// The language is NOT a setting any more: it comes from the page address (/si/... or /en/...), so every page has one language and nothing is stored about it.
// `rest` = the address without the language, used by the language-switch links.
export function AppProvider({ children, lang = 'en', rest = '/' }: { children: ReactNode; lang?: Lang; rest?: string }) {
  const [selected, setSelected] = useState<Selection>({}); // temporary: this browser tab only (sessionStorage), Blueprint V3 section 10.3
  const [ready, setReady] = useState(false);
  const [wrapId, setWrapId] = useState('');
  const [note, setNote] = useState('');
  const [cardText, setCardText] = useState('');

  useEffect(() => { const v = readSaved(); if (v) { setSelected(v.selected); setWrapId(v.wrapId); setNote(v.note); setCardText(v.cardText); } setReady(true); }, []);
  useEffect(() => {
    if (!ready) return;
    try { if (Object.keys(selected).length === 0 && !wrapId && !note && !cardText) sessionStorage.removeItem(BUILDER_KEY); else sessionStorage.setItem(BUILDER_KEY, JSON.stringify({ selected, wrapId, note, cardText })); } catch { /* storage blocked: the idea simply is not kept between pages */ }
  }, [ready, selected, wrapId, note, cardText]);
  // the picked unit is the product itself, or ONE size of it (a product with sizes needs a size)
  const changeQty = useCallback((p: Product, d: number, size?: SizeKey | null) => setSelected(s => setQty(s, p, (s[unitKey(p, p.sizes.length ? size : null)] || 0) + d, size)), []);
  const clearBuilder = useCallback(() => { setSelected({}); setWrapId(''); setNote(''); setCardText(''); }, []);

  return <C.Provider value={{ lang, rest, t: T[lang], selected, changeQty, clearBuilder, wrapId, setWrapId, note, setNote, cardText, setCardText }}>{children}</C.Provider>;
}
export function useApp() { const v = useContext(C); if (!v) throw new Error('useApp must be used inside AppProvider'); return v; }
