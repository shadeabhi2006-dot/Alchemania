import type { Category } from '../game/data/types';
import type { CategoryProgress } from '../game/engine/ProgressionEngine';

interface Props {
  value: Category | 'all';
  onChange: (c: Category | 'all') => void;
  progress: CategoryProgress[];
  /** Show undiscovered totals (Grimoire) or only found counts (inventory). */
  showTotals?: boolean;
  scroll?: boolean;
}

export function CategoryFilter({ value, onChange, progress, showTotals, scroll }: Props) {
  const found = progress.reduce((n, p) => n + p.found, 0);
  const total = progress.reduce((n, p) => n + p.total, 0);
  const chips: { id: Category | 'all'; label: string; count: string }[] = [
    { id: 'all', label: 'All', count: showTotals ? `${found}/${total}` : String(found) },
    ...progress
      .filter((p) => showTotals || p.found > 0 || p.category === value)
      .map((p) => ({ id: p.category, label: p.label, count: showTotals ? `${p.found}/${p.total}` : String(p.found) })),
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Filter by category"
      className={`flex gap-1.5 ${scroll ? 'scroll-thin -mx-1 overflow-x-auto px-1 pb-1' : 'flex-wrap'}`}
    >
      {chips.map((c) => {
        const active = value === c.id;
        return (
          <button
            key={c.id}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(c.id)}
            className={`shrink-0 rounded-full border px-2.5 py-1 font-display text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
              active
                ? 'border-gold-500/80 bg-gold-500/15 text-gold-200'
                : 'border-ink-600 bg-ink-800/60 text-parchment/60 hover:border-veil-500/60 hover:text-parchment'
            }`}
          >
            {c.label} <span className="ml-0.5 font-sans tracking-normal opacity-60">{c.count}</span>
          </button>
        );
      })}
    </div>
  );
}
