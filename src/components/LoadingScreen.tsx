import { LogoMark } from './Logo';

interface Props {
  progress?: number;
  message?: string;
  error?: string | null;
  onRetry?: () => void;
}

export function LoadingScreen({ progress, message = 'Opening the grimoire…', error, onRetry }: Props) {
  return (
    <div className="veil-bg absolute inset-0 z-40 flex flex-col items-center justify-center gap-6 p-6 text-center" role="status" aria-live="polite">
      <LogoMark size={96} spin={!error} />
      <div>
        <h1 className="font-display text-2xl tracking-[0.35em] text-gold-200 sm:text-3xl">ALCHEMANIA</h1>
        <p className="mt-1 text-lg text-parchment/60 italic">A Grimoire of Forbidden Discoveries</p>
      </div>
      {error ? (
        <div className="flex flex-col items-center gap-3">
          <p className="max-w-sm text-blood-400">{error}</p>
          {onRetry && (
            <button className="btn btn-primary" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      ) : (
        <div className="flex w-56 flex-col items-center gap-2">
          <div className="h-px w-full overflow-hidden bg-ink-600">
            <div className="h-full bg-gold-400 transition-[width] duration-200" style={{ width: `${Math.round((progress ?? 0.1) * 100)}%` }} />
          </div>
          <p className="label">{message}</p>
        </div>
      )}
    </div>
  );
}
