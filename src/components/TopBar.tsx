import { BookOpen, Lightbulb, Settings } from 'lucide-react';
import { useGameProgress } from '../hooks/useGameProgress';
import { LogoMark } from './Logo';

interface Props {
  onGrimoire: () => void;
  onSettings: () => void;
  onHint: () => void;
}

export function TopBar({ onGrimoire, onSettings, onHint }: Props) {
  const snap = useGameProgress();
  const found = snap.discovered.length;
  const pct = (found / snap.total) * 100;
  return (
    <header className="relative z-20 flex h-14 shrink-0 items-center gap-3 border-b border-ink-600/60 bg-ink-900/90 px-3 backdrop-blur sm:h-16 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <LogoMark size={30} />
        <div className="min-w-0 leading-none">
          <h1 className="truncate font-display text-sm font-semibold tracking-[0.16em] text-gold-200 min-[400px]:text-base sm:text-lg sm:tracking-[0.3em]">ALCHEMANIA</h1>
          <p className="mt-1 hidden truncate text-sm text-parchment/50 italic md:block">A Grimoire of Forbidden Discoveries</p>
        </div>
      </div>

      <div className="mx-auto hidden min-w-0 flex-col items-center gap-1.5 sm:flex" aria-live="polite">
        <p className="font-display text-[11px] tracking-[0.28em] text-parchment/80">
          <span className="text-gold-200">{found}</span> / {snap.total} DISCOVERED
        </p>
        <div
          className="h-1 w-48 overflow-hidden rounded-full bg-ink-700"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={snap.total}
          aria-valuenow={found}
          aria-label="Discovery progress"
        >
          <div className="h-full rounded-full bg-gradient-to-r from-veil-500 to-gold-400 transition-[width] duration-700" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <nav className="ml-auto flex shrink-0 items-center gap-0.5 sm:ml-0 sm:gap-1" aria-label="Game menu">
        <span className="mr-1 shrink-0 font-display text-[11px] tracking-[0.1em] text-parchment/70 sm:hidden" aria-label={`${found} of ${snap.total} discovered`}>
          <span className="text-gold-200">{found}</span>/{snap.total}
        </span>
        {snap.settings.hints && (
          <button className="icon-btn" onClick={onHint} aria-label="Get a hint (H)" title="Hint (H)" disabled={!snap.hintAvailable}>
            <Lightbulb size={19} />
          </button>
        )}
        <button className="btn btn-primary hidden sm:inline-flex" onClick={onGrimoire} title="Open the Grimoire (G)">
          <BookOpen size={15} /> Grimoire
        </button>
        <button className="icon-btn sm:hidden" onClick={onGrimoire} aria-label="Open the Grimoire">
          <BookOpen size={19} />
        </button>
        <button className="icon-btn" onClick={onSettings} aria-label="Settings" title="Settings">
          <Settings size={19} />
        </button>
      </nav>
    </header>
  );
}
