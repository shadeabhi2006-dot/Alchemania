import { useEffect, useState } from 'react';
import { ELEMENT_BY_ID } from '../game/data/content';
import { ALIGNMENT_THEME, type SummoningEvent } from '../game/engine/SummoningEngine';
import { useGame } from '../hooks/useGameProgress';
import { audio } from '../services/AudioService';
import { ElementIcon } from './ElementIcon';
import { Modal } from './Modal';

const RARITY_LABEL: Record<string, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};

/** The summoning sequence shown the first time an entity is discovered. */
export function EntityModal() {
  const game = useGame();
  const [queue, setQueue] = useState<SummoningEvent[]>([]);
  const current = queue[0] ?? null;

  useEffect(
    () =>
      game.events.on('summon', (s) => {
        audio.play(`summon-${s.entity.alignment}`);
        // Let the canvas summoning circle play for a moment first.
        setTimeout(() => setQueue((q) => [...q, s]), 550);
      }),
    [game],
  );

  const close = () => setQueue((q) => q.slice(1));
  if (!current) return null;
  const { entity } = current;
  const theme = ALIGNMENT_THEME[entity.alignment];
  const element = ELEMENT_BY_ID.get(entity.id)!;

  return (
    <Modal open onClose={close} title={`Summoned: ${entity.name}`} hideTitle className="max-w-lg overflow-y-auto border-transparent bg-ink-950/95">
      <div className="relative flex flex-col items-center px-6 pt-8 pb-7 text-center">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-72"
          style={{ background: `radial-gradient(ellipse at 50% 40%, ${theme.glow}33, transparent 70%)` }}
          aria-hidden="true"
        />
        <p className="label animate-fade-in" style={{ color: theme.primary }}>
          A summoning answers
        </p>

        <div className="relative my-5 flex h-56 w-56 items-center justify-center" aria-hidden="true">
          <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full">
            <g fill="none" stroke={theme.primary} strokeLinecap="round">
              <circle cx="100" cy="100" r="96" strokeOpacity="0.35" strokeWidth="0.8" strokeDasharray="2 6" className="origin-center animate-spin-slow" style={{ transformBox: 'fill-box' }} />
              <g className="origin-center animate-spin-rev" style={{ transformBox: 'fill-box' }}>
                <circle cx="100" cy="100" r="86" strokeWidth="1.4" strokeDasharray="540" strokeDashoffset="540" style={{ animation: 'draw 1.2s ease-out forwards' }} />
                <path d="M100 18 171 141H29zM100 182 29 59h142z" strokeWidth="1" strokeOpacity="0.7" strokeDasharray="800" strokeDashoffset="800" style={{ animation: 'draw 1.6s 0.3s ease-out forwards' }} />
              </g>
              <circle cx="100" cy="100" r="62" stroke={theme.secondary} strokeOpacity="0.6" strokeWidth="0.8" />
            </g>
          </svg>
          <div className="absolute h-36 w-36 animate-glow rounded-full blur-2xl" style={{ background: `${theme.glow}55` }} />
          <div className="relative" style={{ animation: 'materialise 1s 0.35s ease-out both' }}>
            <ElementIcon element={element} size={150} />
          </div>
        </div>

        <h2 className="font-display text-3xl tracking-[0.12em] text-gold-200" style={{ animation: 'fade-up 0.5s 0.7s ease-out both' }}>
          {entity.name}
        </h2>
        <div className="mt-2 flex items-center gap-2" style={{ animation: 'fade-up 0.5s 0.8s ease-out both' }}>
          <span className="rounded-full border px-2.5 py-0.5 font-display text-[10px] tracking-[0.18em] uppercase" style={{ borderColor: `${theme.primary}88`, color: theme.primary }}>
            {theme.label}
          </span>
          <span className="rounded-full border border-ink-500 px-2.5 py-0.5 font-display text-[10px] tracking-[0.18em] text-parchment/70 uppercase">
            {RARITY_LABEL[entity.rarity]}
          </span>
        </div>
        <p className="mt-2 text-sm text-parchment/50 italic">{theme.omen}</p>
        <p className="mt-4 text-xl leading-snug text-parchment/90" style={{ animation: 'fade-up 0.5s 0.9s ease-out both' }}>
          {entity.description}
        </p>
        <p className="mt-3 text-[17px] leading-relaxed text-parchment/65" style={{ animation: 'fade-up 0.5s 1s ease-out both' }}>
          {entity.lore}
        </p>
        <p className="mt-4 font-sans text-xs text-parchment/40">
          Summoned with {current.ingredients.map((id) => ELEMENT_BY_ID.get(id)?.name).join(' + ')}
        </p>
        <button className="btn btn-primary mt-6" onClick={close} data-autofocus>
          Bind to the Grimoire
        </button>
      </div>
    </Modal>
  );
}
