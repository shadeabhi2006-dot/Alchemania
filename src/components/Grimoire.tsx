import { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Lock, Plus, ScrollText, Sparkles, Trophy } from 'lucide-react';
import { ELEMENT_BY_ID, ELEMENTS } from '../game/data/content';
import { ALIGNMENTS, CATEGORIES, type Category, type ElementDef } from '../game/data/types';
import { ALIGNMENT_THEME } from '../game/engine/SummoningEngine';
import { useGame, useGameProgress } from '../hooks/useGameProgress';
import { CategoryFilter } from './CategoryFilter';
import { ElementIcon } from './ElementIcon';
import { Modal } from './Modal';

type Tab = 'entries' | 'entities' | 'chronicle' | 'achievements';

const RARITY_STYLE: Record<string, string> = {
  common: 'text-parchment/55 border-ink-500',
  uncommon: 'text-mist-300 border-mist-300/40',
  rare: 'text-veil-300 border-veil-400/50',
  epic: 'text-gold-300 border-gold-500/60',
  legendary: 'text-blood-400 border-blood-400/60',
};

function RarityBadge({ rarity }: { rarity: string }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 font-display text-[9px] tracking-[0.16em] uppercase ${RARITY_STYLE[rarity]}`}>{rarity}</span>
  );
}

const names = (ids: readonly string[]) => ids.map((id) => ELEMENT_BY_ID.get(id)?.name ?? '???').join(' + ');

function EntryCard({ el, found, active, onOpen }: { el: ElementDef; found: boolean; active: boolean; onOpen: () => void }) {
  const cat = CATEGORIES.find((c) => c.id === el.category)!.label;
  if (!found) {
    return (
      <div className="flex flex-col items-center gap-1 rounded-lg border border-ink-700/60 bg-ink-900/40 p-2 text-center" aria-label={`Undiscovered ${cat} entry`}>
        <ElementIcon element={el} size={56} hidden className="opacity-45" />
        <span className="font-display text-xs tracking-[0.3em] text-parchment/25">???</span>
        <span className="font-sans text-[10px] text-parchment/25">{cat}</span>
      </div>
    );
  }
  return (
    <button
      onClick={onOpen}
      aria-pressed={active}
      className={`group flex flex-col items-center gap-1 rounded-lg border p-2 text-center transition-colors ${
        active ? 'border-gold-500/70 bg-gold-500/10' : 'border-ink-600/60 bg-ink-800/50 hover:border-veil-500/60'
      }`}
    >
      <ElementIcon element={el} size={56} className="transition-transform group-hover:scale-105" />
      <span className="line-clamp-2 text-[14px] leading-tight font-semibold text-parchment/90">{el.name}</span>
      <RarityBadge rarity={el.rarity} />
    </button>
  );
}

function EntryDetail({ el, onBack, onAdd }: { el: ElementDef; onBack?: () => void; onAdd: () => void }) {
  const game = useGame();
  const snap = useGameProgress();
  const record = snap.history.find((h) => h.id === el.id);
  const known = game.recipes.recipesFor(el.id).filter((r) => r.ingredients.every((i) => snap.discoveredSet.has(i)));
  const leadsTo = game.recipes
    .recipesUsing(el.id)
    .filter((r) => snap.discoveredSet.has(r.result) && r.ingredients.every((i) => snap.discoveredSet.has(i)));
  const theme = el.alignment ? ALIGNMENT_THEME[el.alignment] : null;
  const cat = CATEGORIES.find((c) => c.id === el.category)!.label;

  return (
    <article className="flex flex-col items-center gap-3 p-5 text-center" aria-label={`${el.name} details`}>
      {onBack && (
        <button className="btn self-start" onClick={onBack}>
          <ArrowLeft size={14} /> Back
        </button>
      )}
      <div className="relative">
        {theme && <div className="absolute inset-2 rounded-full blur-xl" style={{ background: `${theme.glow}40` }} aria-hidden="true" />}
        <ElementIcon element={el} size={128} className="relative" />
      </div>
      <div>
        <h3 className="font-display text-2xl tracking-[0.08em] text-gold-200">{el.name}</h3>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
          <span className="label">{cat}</span>
          <RarityBadge rarity={el.rarity} />
          {theme && (
            <span className="rounded-full border px-2 py-0.5 font-display text-[9px] tracking-[0.16em] uppercase" style={{ color: theme.primary, borderColor: `${theme.primary}77` }}>
              {theme.label}
            </span>
          )}
        </div>
      </div>
      <p className="text-lg leading-snug text-parchment/85">{el.description}</p>
      {el.lore && <p className="text-[16px] leading-relaxed text-parchment/60 italic">{el.lore}</p>}
      <div className="ornament my-1 w-full" />
      <dl className="w-full space-y-3 text-left font-sans text-[13px]">
        <div>
          <dt className="label">{record?.ingredients ? 'First discovered' : 'Origin'}</dt>
          <dd className="mt-0.5 text-parchment/75">
            {record?.ingredients ? (
              <>
                {names(record.ingredients)}
                {record.at > 0 && <span className="text-parchment/40"> · {new Date(record.at).toLocaleString()}</span>}
              </>
            ) : (
              'One of the four primal elements, known to every witch.'
            )}
          </dd>
        </div>
        {known.length > 0 && (
          <div>
            <dt className="label">Known recipes</dt>
            {known.map((r) => (
              <dd key={r.ingredients.join()} className="mt-0.5 text-parchment/75">
                {names(r.ingredients)}
              </dd>
            ))}
          </div>
        )}
        {leadsTo.length > 0 && (
          <div>
            <dt className="label">Leads to</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {leadsTo.map((r) => (
                <span key={r.ingredients.join() + r.result} className="rounded border border-ink-600 bg-ink-800 px-1.5 py-0.5 text-parchment/70">
                  {names(r.ingredients)} → <span className="text-gold-200">{ELEMENT_BY_ID.get(r.result)?.name}</span>
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>
      <button className="btn btn-primary mt-2" onClick={onAdd}>
        <Plus size={14} /> Add to workspace
      </button>
    </article>
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
}

export function Grimoire({ open, onClose }: Props) {
  const game = useGame();
  const snap = useGameProgress();
  const [tab, setTab] = useState<Tab>('entries');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [selected, setSelected] = useState<string | null>(null);

  const entries = useMemo(() => ELEMENTS.filter((e) => category === 'all' || e.category === category), [category]);
  const selectedEl = selected && snap.discoveredSet.has(selected) ? ELEMENT_BY_ID.get(selected)! : null;
  const found = snap.discovered.length;

  const tabs: { id: Tab; label: string; icon: typeof BookOpen }[] = [
    { id: 'entries', label: 'Entries', icon: BookOpen },
    { id: 'entities', label: 'Entities', icon: Sparkles },
    { id: 'chronicle', label: 'Chronicle', icon: ScrollText },
    { id: 'achievements', label: 'Achievements', icon: Trophy },
  ];

  const add = (id: string) => {
    game.spawn(id);
    onClose();
  };

  const grid = (list: readonly ElementDef[]) => (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2">
      {list.map((el) => (
        <li key={el.id}>
          <EntryCard el={el} found={snap.discoveredSet.has(el.id)} active={selected === el.id} onOpen={() => setSelected(el.id)} />
        </li>
      ))}
    </ul>
  );

  let content: React.ReactNode;
  if (tab === 'entries') {
    content = (
      <>
        <div className="mb-4">
          <CategoryFilter value={category} onChange={setCategory} progress={snap.categoryProgress} showTotals />
        </div>
        {grid(entries)}
      </>
    );
  } else if (tab === 'entities') {
    content = (
      <div className="space-y-6">
        {ALIGNMENTS.map((a) => {
          const list = ELEMENTS.filter((e) => e.alignment === a.id);
          const n = list.filter((e) => snap.discoveredSet.has(e.id)).length;
          const theme = ALIGNMENT_THEME[a.id];
          return (
            <section key={a.id} aria-label={`${a.label} entities`}>
              <header className="mb-2 flex items-baseline justify-between border-b pb-1.5" style={{ borderColor: `${theme.primary}33` }}>
                <h3 className="font-display text-sm tracking-[0.25em] uppercase" style={{ color: theme.primary }}>
                  {a.label}
                </h3>
                <span className="font-sans text-xs text-parchment/50">
                  {n} / {list.length} summoned
                </span>
              </header>
              {grid(list)}
            </section>
          );
        })}
      </div>
    );
  } else if (tab === 'chronicle') {
    const log = [...snap.history].filter((h) => h.ingredients).reverse();
    content =
      log.length === 0 ? (
        <p className="py-12 text-center text-lg text-parchment/45 italic">Your chronicle is unwritten. Make your first discovery.</p>
      ) : (
        <ol className="space-y-1.5">
          {log.map((h) => {
            const el = ELEMENT_BY_ID.get(h.id)!;
            return (
              <li key={h.id}>
                <button
                  onClick={() => setSelected(h.id)}
                  className="flex w-full items-center gap-3 rounded-lg border border-ink-700 bg-ink-800/40 p-2 text-left hover:border-veil-500/50"
                >
                  <ElementIcon element={el} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold text-parchment/90">{el.name}</span>
                    <span className="block font-sans text-xs text-parchment/45">{names(h.ingredients!)}</span>
                  </span>
                  <time className="shrink-0 font-sans text-[11px] text-parchment/35" dateTime={new Date(h.at).toISOString()}>
                    {new Date(h.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{' '}
                    {new Date(h.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                  </time>
                </button>
              </li>
            );
          })}
        </ol>
      );
  } else {
    const ctx = { discovered: snap.discoveredSet, stats: snap.stats };
    content = (
      <ul className="grid gap-2 sm:grid-cols-2">
        {game.progression.achievements.map((a) => {
          const unlocked = snap.achievements.get(a.id);
          const value = Math.min(a.progress(ctx), a.target);
          return (
            <li key={a.id} className={`flex items-center gap-3 rounded-lg border p-3 ${unlocked ? 'border-gold-500/50 bg-gold-500/5' : 'border-ink-700 bg-ink-800/40'}`}>
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${unlocked ? 'border-gold-400 text-gold-200' : 'border-ink-500 text-parchment/30'}`}>
                {unlocked ? <Trophy size={18} /> : <Lock size={16} />}
              </div>
              <div className="min-w-0 flex-1">
                <p className={`font-display text-sm ${unlocked ? 'text-gold-200' : 'text-parchment/70'}`}>{a.name}</p>
                <p className="text-[15px] leading-tight text-parchment/55">{a.description}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-ink-700">
                    <div className="h-full bg-gradient-to-r from-veil-500 to-gold-400" style={{ width: `${(value / a.target) * 100}%` }} />
                  </div>
                  <span className="font-sans text-[10px] text-parchment/45">
                    {value}/{a.target}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="The Grimoire" className="h-[94dvh] max-w-6xl" closeLabel="Close the Grimoire">
      <div className="flex shrink-0 flex-col gap-3 border-b border-ink-600/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <p className="font-display text-sm tracking-[0.28em] text-parchment/85">
            <span className="text-gold-200">{found}</span> / {snap.total} DISCOVERED
          </p>
          <div className="h-1 w-28 overflow-hidden rounded-full bg-ink-700" aria-hidden="true">
            <div className="h-full bg-gradient-to-r from-veil-500 to-gold-400" style={{ width: `${(found / snap.total) * 100}%` }} />
          </div>
        </div>
        <div role="tablist" aria-label="Grimoire sections" className="scroll-thin -mx-1 flex gap-1 overflow-x-auto px-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-[11px] tracking-[0.14em] uppercase transition-colors ${
                tab === t.id ? 'bg-gold-500/15 text-gold-200' : 'text-parchment/55 hover:text-parchment'
              }`}
            >
              <t.icon size={13} /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className={`scroll-thin min-h-0 flex-1 overflow-y-auto p-4 sm:p-5 ${selectedEl ? 'hidden lg:block' : ''}`} role="tabpanel">
          {content}
        </div>
        {selectedEl ? (
          <div className="scroll-thin min-h-0 w-full overflow-y-auto border-ink-600/60 lg:w-[360px] lg:shrink-0 lg:border-l">
            <div className="lg:hidden">
              <EntryDetail el={selectedEl} onBack={() => setSelected(null)} onAdd={() => add(selectedEl.id)} />
            </div>
            <div className="hidden lg:block">
              <EntryDetail el={selectedEl} onAdd={() => add(selectedEl.id)} />
            </div>
          </div>
        ) : (
          <div className="hidden w-[360px] shrink-0 flex-col items-center justify-center gap-2 border-l border-ink-600/60 p-8 text-center lg:flex">
            <BookOpen size={28} className="text-gold-500/60" />
            <p className="text-lg text-parchment/45 italic">Select a discovered entry to read its page.</p>
            <p className="font-sans text-xs text-parchment/30">Undiscovered pages stay sealed until you find them.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
