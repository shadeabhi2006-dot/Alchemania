import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDownAZ, ChevronUp, History, Shapes } from 'lucide-react';
import { ELEMENT_BY_ID, ELEMENTS } from '../game/data/content';
import type { Category, ElementDef } from '../game/data/types';
import { workspaceBridge } from '../game/WorkspaceBridge';
import { useGame, useGameProgress } from '../hooks/useGameProgress';
import { audio } from '../services/AudioService';
import { CategoryFilter } from './CategoryFilter';
import { ElementIcon } from './ElementIcon';
import { SearchBar } from './SearchBar';

type Axis = 'x' | 'y';

interface DragState {
  id: string;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  dragging: boolean;
  scrollAxis: Axis;
}

/**
 * Pointer-based dragging from the DOM list onto the Phaser canvas. Works for
 * mouse, pen and touch; on touch, moving along the list's scroll axis scrolls.
 */
function useElementDrag(onAdd: (id: string) => void) {
  const state = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number; over: boolean } | null>(null);
  const detach = useRef<(() => void) | null>(null);

  useEffect(() => () => detach.current?.(), []);

  const begin = (s: DragState) => {
    detach.current?.();
    state.current = s;
    const move = (e: PointerEvent) => {
      const st = state.current;
      if (!st || st.pointerId !== e.pointerId) return;
      if (!st.dragging) {
        const dx = Math.abs(e.clientX - st.startX);
        const dy = Math.abs(e.clientY - st.startY);
        if (Math.max(dx, dy) < 7) return;
        const alongScroll = st.scrollAxis === 'y' ? dy > dx : dx > dy;
        if (st.pointerType === 'touch' && alongScroll) {
          end(); // the user is scrolling the list
          return;
        }
        st.dragging = true;
        audio.play('pickup');
      }
      if (st.pointerType === 'touch') e.preventDefault();
      setGhost({ id: st.id, x: e.clientX, y: e.clientY, over: workspaceBridge.isOverWorkspace(e.clientX, e.clientY) });
    };
    const up = (e: PointerEvent) => {
      const st = state.current;
      if (!st || st.pointerId !== e.pointerId) return;
      end();
      if (!st.dragging) return;
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
      if (workspaceBridge.dropAt(st.id, e.clientX, e.clientY)) audio.play('drop');
    };
    const end = () => {
      state.current = null;
      setGhost(null);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      detach.current = null;
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    detach.current = end;
  };

  const handlers = (id: string, scrollAxis: Axis) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      audio.unlock();
      begin({ id, pointerId: e.pointerId, pointerType: e.pointerType, startX: e.clientX, startY: e.clientY, dragging: false, scrollAxis });
    },
    onClick: () => {
      if (suppressClick.current) {
        suppressClick.current = false;
        return;
      }
      onAdd(id);
    },
  });

  const ghostEl =
    ghost &&
    createPortal(
      <div
        className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-1/2 transition-transform duration-75"
        style={{ left: ghost.x, top: ghost.y, transform: `translate(-50%, -50%) scale(${ghost.over ? 1.1 : 0.95})` }}
        aria-hidden="true"
      >
        <ElementIcon element={ELEMENT_BY_ID.get(ghost.id)!} size={64} className="drop-shadow-[0_0_14px_rgba(217,180,95,0.45)]" />
      </div>,
      document.body,
    );

  return { handlers, ghostEl };
}

function ElementTile({ el, props, compact }: { el: ElementDef; props: ReturnType<ReturnType<typeof useElementDrag>['handlers']>; compact?: boolean }) {
  return (
    <button
      {...props}
      title={`${el.name}: ${el.description}`}
      aria-label={`Add ${el.name} to the workspace`}
      className={`group flex shrink-0 flex-col items-center gap-1 rounded-lg border border-transparent p-1.5 text-center transition-colors hover:border-ink-500 hover:bg-ink-700/50 active:scale-95 ${
        compact ? 'w-[68px] touch-pan-x' : 'touch-pan-y'
      }`}
    >
      <ElementIcon element={el} size={compact ? 44 : 48} className="transition-transform group-hover:scale-105" />
      <span className="line-clamp-2 text-[13px] leading-tight font-semibold text-parchment/85 group-hover:text-gold-200">{el.name}</span>
    </button>
  );
}

type SortMode = 'found' | 'alpha';

interface Props {
  variant: 'sidebar' | 'drawer';
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  searchRef?: React.Ref<HTMLInputElement>;
}

export function ElementInventory({ variant, open = false, onOpenChange, searchRef }: Props) {
  const game = useGame();
  const snap = useGameProgress();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [sort, setSort] = useState<SortMode>('found');

  const add = (id: string) => {
    game.spawn(id);
    audio.play('ui');
    if (variant === 'drawer') onOpenChange?.(false);
  };
  const { handlers, ghostEl } = useElementDrag(add);

  const discovered = useMemo(() => snap.discovered.map((id) => ELEMENT_BY_ID.get(id)!).filter(Boolean), [snap.discovered]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = discovered.filter((e) => (category === 'all' || e.category === category) && (!q || e.name.toLowerCase().includes(q)));
    if (sort === 'alpha') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else {
      const order = new Map(ELEMENTS.map((e, i) => [e.id, i]));
      list = [...list].sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    }
    return list;
  }, [discovered, query, category, sort]);

  const recent = snap.recent.map((id) => ELEMENT_BY_ID.get(id)!).filter(Boolean);

  const body = (
    <>
      <div className="space-y-3 px-3 pt-3 pb-2">
        <SearchBar ref={searchRef} value={query} onChange={setQuery} />
        <CategoryFilter value={category} onChange={setCategory} progress={snap.categoryProgress} scroll={variant === 'drawer'} />
      </div>

      {recent.length > 0 && !query && category === 'all' && (
        <section className="px-3 pb-2" aria-label="Recently discovered">
          <h3 className="label mb-1.5 flex items-center gap-1.5">
            <History size={11} /> Recently discovered
          </h3>
          <div className="scroll-thin -mx-1 flex gap-0.5 overflow-x-auto pb-1">
            {recent.map((el) => (
              <ElementTile key={el.id} el={el} props={handlers(el.id, 'x')} compact />
            ))}
          </div>
        </section>
      )}

      <div className="flex items-center justify-between px-3 pb-1">
        <h3 className="label">
          Collection <span className="font-sans tracking-normal opacity-70">({filtered.length})</span>
        </h3>
        <button
          className="flex items-center gap-1 rounded px-1.5 py-1 font-display text-[10px] tracking-[0.12em] text-parchment/55 uppercase hover:text-gold-200"
          onClick={() => setSort(sort === 'found' ? 'alpha' : 'found')}
          aria-label={sort === 'found' ? 'Sorted by category. Switch to alphabetical' : 'Sorted alphabetically. Switch to category order'}
        >
          {sort === 'found' ? <Shapes size={12} /> : <ArrowDownAZ size={12} />}
          {sort === 'found' ? 'By kind' : 'A–Z'}
        </button>
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {filtered.length === 0 ? (
          <p className="px-3 py-8 text-center text-parchment/45 italic">
            {query ? `Nothing in your collection matches “${query}”.` : 'Nothing discovered here yet.'}
          </p>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(80px,1fr))] gap-0.5" aria-label="Discovered elements">
            {filtered.map((el) => (
              <li key={el.id} className="flex justify-center">
                <ElementTile el={el} props={handlers(el.id, 'y')} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="hidden border-t border-ink-600/50 px-4 py-2 font-sans text-[11px] text-parchment/40 md:block">
        Drag onto the canvas, or click to add. Drop one element onto another to combine.
      </p>
    </>
  );

  if (variant === 'sidebar') {
    return (
      <aside className="flex h-full w-[300px] shrink-0 flex-col border-r border-ink-600/60 bg-ink-850/80 lg:w-[330px]" aria-label="Element collection">
        {body}
        {ghostEl}
      </aside>
    );
  }

  // Mobile bottom drawer: a quick-add strip when closed, the full collection when open.
  const quick = [...recent, ...discovered.filter((d) => !snap.recent.includes(d.id))];
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-ink-950/60" onClick={() => onOpenChange?.(false)} aria-hidden="true" />}
      <aside
        className={`fixed inset-x-0 bottom-0 z-30 flex flex-col rounded-t-2xl border-t border-ink-500/70 bg-ink-850/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_40px_rgba(0,0,0,0.6)] backdrop-blur-md transition-[height] duration-300 ${
          open ? 'h-[72dvh]' : 'h-auto'
        }`}
        aria-label="Element collection"
      >
        <button
          className="flex w-full items-center justify-between px-4 pt-2 pb-1"
          onClick={() => onOpenChange?.(!open)}
          aria-expanded={open}
          aria-label={open ? 'Close collection' : 'Open full collection'}
        >
          <span className="label">
            Collection <span className="font-sans tracking-normal">· {discovered.length}</span>
          </span>
          <span className="mx-auto h-1 w-10 rounded-full bg-ink-500" aria-hidden="true" />
          <ChevronUp size={18} className={`text-parchment/60 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open ? (
          <div className="flex min-h-0 flex-1 flex-col">{body}</div>
        ) : (
          <div className="scroll-thin flex gap-0.5 overflow-x-auto px-2 pb-2" aria-label="Quick add">
            {quick.map((el) => (
              <ElementTile key={el.id} el={el} props={handlers(el.id, 'x')} compact />
            ))}
          </div>
        )}
        {ghostEl}
      </aside>
    </>
  );
}
