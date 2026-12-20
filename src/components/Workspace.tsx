import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Eraser, Keyboard, LayoutGrid, Undo2 } from 'lucide-react';
import type Phaser from 'phaser';
import { createPhaserGame, getGameScene } from '../game/PhaserGame';
import { workspaceBridge } from '../game/WorkspaceBridge';
import { useGame, useGameProgress } from '../hooks/useGameProgress';
import { audio } from '../services/AudioService';
import { HintPanel } from './HintPanel';

interface Props {
  onBootProgress?: (p: number) => void;
  onReady?: () => void;
  bottomInset?: number;
}

const KEY_HELP: [string, string][] = [
  ['Arrow keys', 'Move focus between elements'],
  ['Enter / Space', 'Select, then combine with another'],
  ['Shift + Arrows', 'Move the focused element'],
  ['D', 'Duplicate the focused element'],
  ['Delete', 'Banish the focused element'],
  ['Esc', 'Cancel the selection'],
  ['Ctrl/⌘ + Z', 'Undo last combination'],
  ['G · H · /', 'Grimoire · Hint · Search'],
];

export function Workspace({ onBootProgress, onReady, bottomInset = 0 }: Props) {
  const game = useGame();
  const snap = useGameProgress();
  const host = useRef<HTMLDivElement>(null);
  const phaser = useRef<Phaser.Game | null>(null);
  const [showKeys, setShowKeys] = useState(false);
  const callbacks = useRef({ onBootProgress, onReady });
  callbacks.current = { onBootProgress, onReady };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const instance = createPhaserGame(el, game);
    phaser.current = instance;
    workspaceBridge.el = el;
    workspaceBridge.game = instance;
    workspaceBridge.controller = game;
    instance.events.on('boot-progress', (v: number) => callbacks.current.onBootProgress?.(v));
    instance.events.once('scene-ready', () => callbacks.current.onReady?.());
    return () => {
      workspaceBridge.el = null;
      workspaceBridge.game = null;
      instance.destroy(true);
      phaser.current = null;
    };
  }, [game]);

  useEffect(() => {
    game.setBottomInset(bottomInset);
    getGameScene(phaser.current)?.onResize();
  }, [game, bottomInset]);

  // Let the scene pick up motion settings.
  useEffect(() => {
    getGameScene(phaser.current)?.applySettings();
  }, [snap.settings.motion]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const scene = getGameScene(phaser.current);
    if (!scene || e.target !== e.currentTarget) return;
    const step = e.shiftKey ? 24 : 0;
    const map: Record<string, () => void> = {
      ArrowRight: () => (step ? scene.moveFocused(step, 0) : scene.focusStep(1)),
      ArrowDown: () => (step ? scene.moveFocused(0, step) : scene.focusStep(1)),
      ArrowLeft: () => (step ? scene.moveFocused(-step, 0) : scene.focusStep(-1)),
      ArrowUp: () => (step ? scene.moveFocused(0, -step) : scene.focusStep(-1)),
      Enter: () => scene.activateFocused(),
      ' ': () => scene.activateFocused(),
      Delete: () => scene.removeFocused(),
      Backspace: () => scene.removeFocused(),
      d: () => scene.duplicateFocused(),
      Escape: () => scene.cancelSelection(),
    };
    const fn = map[e.key];
    if (fn && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      audio.unlock();
      fn();
    }
  };

  return (
    <section className="veil-bg relative min-h-0 flex-1 overflow-hidden" aria-label="Crafting workspace">
      <div
        ref={host}
        tabIndex={0}
        role="application"
        aria-roledescription="crafting canvas"
        aria-label="Crafting canvas. Use arrow keys to move between elements, Enter to select and combine."
        aria-describedby="workspace-help"
        onKeyDown={onKeyDown}
        onBlur={() => getGameScene(phaser.current)?.blurFocus()}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) getGameScene(phaser.current)?.focusStep(0);
        }}
        className="absolute inset-0 touch-none outline-none focus-visible:ring-1 focus-visible:ring-gold-500/40 focus-visible:ring-inset [&_canvas]:block"
      />
      <p id="workspace-help" className="sr-only">
        Drag elements onto each other to combine them, or tap one and then another. Double-tap to duplicate. Drag an element to the
        banish circle to remove it.
      </p>
      <div className="vignette pointer-events-none absolute inset-0" aria-hidden="true" />

      {snap.workspaceCount === 0 && snap.ready && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 text-center" style={{ paddingBottom: bottomInset + 32 }}>
          <div className="animate-fade-in">
            <p className="label">The workspace lies empty</p>
            <p className="mt-2 text-lg text-parchment/55 italic">Draw elements from your collection and let them meet.</p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center p-3">
        <HintPanel />
      </div>

      <div className="absolute top-3 left-3 flex flex-col gap-1 rounded-xl border border-ink-600/60 bg-ink-850/80 p-1 backdrop-blur" role="toolbar" aria-label="Workspace tools">
        <button className="icon-btn" onClick={() => game.undo()} disabled={!snap.canUndo} aria-label="Undo last combination (Ctrl+Z)" title="Undo (Ctrl+Z)">
          <Undo2 size={18} />
        </button>
        <button className="icon-btn" onClick={() => game.tidy()} disabled={snap.workspaceCount === 0} aria-label="Tidy workspace" title="Tidy">
          <LayoutGrid size={18} />
        </button>
        <button className="icon-btn" onClick={() => game.clearWorkspace()} disabled={snap.workspaceCount === 0} aria-label="Clear workspace (undoable)" title="Clear (undoable)">
          <Eraser size={18} />
        </button>
        <button
          className="icon-btn hidden md:inline-flex"
          onClick={() => setShowKeys((v) => !v)}
          aria-expanded={showKeys}
          aria-controls="key-help"
          aria-label="Keyboard controls"
          title="Keyboard controls"
        >
          <Keyboard size={18} />
        </button>
      </div>

      {showKeys && (
        <div id="key-help" className="panel absolute top-3 left-16 z-10 w-72 animate-fade-in p-4">
          <p className="label mb-2">Keyboard controls</p>
          <dl className="space-y-1.5 font-sans text-xs">
            {KEY_HELP.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-gold-200">{k}</dt>
                <dd className="text-right text-parchment/65">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
