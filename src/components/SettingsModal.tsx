import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { MotionSetting } from '../game/settings';
import { useGame, useGameProgress } from '../hooks/useGameProgress';
import { audio } from '../services/AudioService';
import { Modal } from './Modal';

function Toggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      <span>
        <span className="block text-[17px] text-parchment/90">{label}</span>
        <span className="block font-sans text-xs text-parchment/45">{description}</span>
      </span>
      <span className="relative shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="block h-6 w-11 rounded-full border border-ink-500 bg-ink-700 transition-colors peer-checked:border-gold-500 peer-checked:bg-gold-500/30 peer-focus-visible:ring-2 peer-focus-visible:ring-gold-400" />
        <span className="absolute top-1 left-1 h-4 w-4 rounded-full bg-parchment/60 transition-transform peer-checked:translate-x-5 peer-checked:bg-gold-200" />
      </span>
    </label>
  );
}

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const game = useGame();
  const { settings, storage, discovered, total } = useGameProgress();
  const [confirmReset, setConfirmReset] = useState(false);

  const motionOptions: { id: MotionSetting; label: string }[] = [
    { id: 'system', label: 'System' },
    { id: 'full', label: 'Full' },
    { id: 'reduced', label: 'Reduced' },
  ];

  return (
    <Modal open={open} onClose={onClose} title="Settings" className="max-w-md">
      <div className="scroll-thin overflow-y-auto px-5 py-3">
        <section aria-labelledby="s-sound">
          <h3 id="s-sound" className="label mt-1 mb-1">
            Sound
          </h3>
          <Toggle
            label="Sound effects"
            description="Combinations, discoveries and summonings."
            checked={settings.sound}
            onChange={(v) => {
              game.updateSettings({ sound: v });
              if (v) {
                audio.unlock();
                setTimeout(() => audio.play('select'), 30);
              }
            }}
          />
          <label className="flex items-center gap-4 py-2">
            <span className="w-20 text-[17px] text-parchment/90">Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              disabled={!settings.sound}
              onChange={(e) => game.updateSettings({ volume: Number(e.target.value) })}
              onPointerUp={() => audio.play('select')}
              className="flex-1 accent-gold-400 disabled:opacity-40"
              aria-label="Volume"
            />
          </label>
          <Toggle
            label="Ambient drone"
            description="A low, slowly shifting background hum."
            checked={settings.ambience}
            onChange={(v) => {
              audio.unlock();
              game.updateSettings({ ambience: v });
            }}
          />
        </section>

        <div className="ornament my-3" />

        <section aria-labelledby="s-motion">
          <h3 id="s-motion" className="label mb-2">
            Motion
          </h3>
          <div role="radiogroup" aria-labelledby="s-motion" className="grid grid-cols-3 gap-1 rounded-lg border border-ink-600 bg-ink-900/60 p-1">
            {motionOptions.map((o) => (
              <button
                key={o.id}
                role="radio"
                aria-checked={settings.motion === o.id}
                onClick={() => game.updateSettings({ motion: o.id })}
                className={`rounded-md py-1.5 font-display text-[11px] tracking-[0.12em] uppercase ${
                  settings.motion === o.id ? 'bg-gold-500/20 text-gold-200' : 'text-parchment/55 hover:text-parchment'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 font-sans text-xs text-parchment/45">“System” follows your device’s reduced-motion preference.</p>
        </section>

        <div className="ornament my-3" />

        <section aria-labelledby="s-play">
          <h3 id="s-play" className="label mb-1">
            Play
          </h3>
          <Toggle label="Hints" description="Show the hint button. Hints never reveal names." checked={settings.hints} onChange={(v) => game.updateSettings({ hints: v })} />
        </section>

        <div className="ornament my-3" />

        <section aria-labelledby="s-data" className="pb-3">
          <h3 id="s-data" className="label mb-1">
            Progress
          </h3>
          <p className="font-sans text-xs text-parchment/50">
            {discovered.length} of {total} discovered. Saved automatically on this device ({storage === 'indexeddb' ? 'IndexedDB' : storage}). Works offline.
          </p>
          {!confirmReset ? (
            <button className="btn btn-danger mt-3" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={14} /> Reset progress
            </button>
          ) : (
            <div className="mt-3 rounded-lg border border-blood-600 bg-blood-600/10 p-3" role="alertdialog" aria-label="Confirm reset">
              <p className="text-[16px] text-parchment/85">Erase every discovery and start again with the four primal elements?</p>
              <div className="mt-3 flex gap-2">
                <button
                  className="btn btn-danger"
                  onClick={async () => {
                    await game.resetProgress();
                    game.seedStarters();
                    setConfirmReset(false);
                    onClose();
                  }}
                >
                  Erase everything
                </button>
                <button className="btn" onClick={() => setConfirmReset(false)} data-autofocus>
                  Keep my grimoire
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}
