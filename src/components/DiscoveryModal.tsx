import { useEffect, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
import { ELEMENT_BY_ID } from '../game/data/content';
import type { ElementDef } from '../game/data/types';
import { CATEGORIES } from '../game/data/types';
import { useGame } from '../hooks/useGameProgress';
import { ElementIcon } from './ElementIcon';

type Toast =
  | { key: number; kind: 'discovery'; element: ElementDef; ingredients: string[] }
  | { key: number; kind: 'achievement'; name: string; description: string };

const LIFETIME = 4800;
type NewToast = Toast extends infer T ? (T extends Toast ? Omit<T, 'key'> : never) : never;

/**
 * First-discovery notifications. Entities get the full summoning modal
 * instead (EntityModal); everything else appears here as a toast.
 */
export function DiscoveryModal({ mobile }: { mobile: boolean }) {
  const game = useGame();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  useEffect(() => {
    const push = (t: NewToast) => {
      const key = ++seq.current;
      setToasts((list) => [...list.slice(mobile ? -1 : -2), { ...t, key } as Toast]);
      setTimeout(() => setToasts((list) => list.filter((x) => x.key !== key)), LIFETIME);
    };
    const offs = [
      game.events.on('discovery', (d) => {
        if (!d.isEntity) push({ kind: 'discovery', element: d.element, ingredients: d.ingredients });
      }),
      game.events.on('achievement', (a) => push({ kind: 'achievement', name: a.name, description: a.description })),
    ];
    return () => offs.forEach((o) => o());
  }, [game, mobile]);

  return (
    <div
      className={`pointer-events-none fixed z-40 flex flex-col gap-2 ${mobile ? 'inset-x-3 top-16' : 'right-5 bottom-5 w-[360px]'}`}
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((t) =>
        t.kind === 'discovery' ? (
          <div key={t.key} className="panel flex animate-fade-up items-center gap-3 border-gold-500/40 p-3 pr-4">
            <div className="relative shrink-0">
              <div className="absolute inset-0 animate-glow rounded-full bg-gold-400/25 blur-md" aria-hidden="true" />
              <ElementIcon element={t.element} size={mobile ? 40 : 56} className="relative" />
            </div>
            <div className="min-w-0">
              <p className="label text-gold-300/90">
                New discovery · {CATEGORIES.find((c) => c.id === t.element.category)?.label}
              </p>
              <p className="font-display text-lg leading-tight text-gold-200">{t.element.name}</p>
              <p className={`text-[15px] leading-snug text-parchment/70 ${mobile ? 'line-clamp-1' : 'line-clamp-2'}`}>{t.element.description}</p>
              <p className="mt-0.5 font-sans text-[11px] text-parchment/40">
                {t.ingredients.map((id) => ELEMENT_BY_ID.get(id)?.name).join(' + ')}
              </p>
            </div>
          </div>
        ) : (
          <div key={t.key} className="panel flex animate-fade-up items-center gap-3 border-veil-500/50 p-3 pr-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold-500/60 bg-gold-500/10 text-gold-200">
              <Trophy size={20} />
            </div>
            <div className="min-w-0">
              <p className="label">Achievement unlocked</p>
              <p className="font-display text-base text-gold-200">{t.name}</p>
              {!mobile && <p className="text-[15px] text-parchment/65">{t.description}</p>}
            </div>
          </div>
        ),
      )}
    </div>
  );
}
