import { Lightbulb, X } from 'lucide-react';
import { ELEMENT_BY_ID } from '../game/data/content';
import { CATEGORIES } from '../game/data/types';
import { useGame, useGameProgress } from '../hooks/useGameProgress';

/** Shows the current hint. Never names the hidden result, only its kind. */
export function HintPanel() {
  const game = useGame();
  const { hint } = useGameProgress();
  if (!hint) return null;
  const kind = CATEGORIES.find((c) => c.id === hint.category)?.label ?? 'hidden';
  const names = hint.ingredients.map((id) => ELEMENT_BY_ID.get(id)?.name ?? id);
  return (
    <div className="panel pointer-events-auto flex max-w-sm animate-fade-up items-start gap-3 px-4 py-3" role="status" aria-live="polite">
      <Lightbulb size={18} className="mt-0.5 shrink-0 text-gold-300" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="label">A whisper from the grimoire</p>
        <p className="mt-1 text-[17px] leading-snug text-parchment/90">
          A hidden <em className="text-veil-300">{kind}</em> entry stirs.{' '}
          {hint.level === 1 ? (
            <>
              Begin with <strong className="text-gold-200">{names[0]}</strong>…
            </>
          ) : (
            <>
              Combine <strong className="text-gold-200">{names[0]}</strong> with <strong className="text-gold-200">{names[1]}</strong>.
            </>
          )}
        </p>
        {hint.level === 1 && (
          <button className="mt-2 font-display text-[10px] tracking-[0.16em] text-veil-300 uppercase hover:text-gold-200" onClick={() => game.requestHint()}>
            Reveal more
          </button>
        )}
      </div>
      <button className="-mt-1 -mr-2 rounded p-1.5 text-parchment/50 hover:text-gold-200" onClick={() => game.dismissHint()} aria-label="Dismiss hint">
        <X size={15} />
      </button>
    </div>
  );
}
