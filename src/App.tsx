import { useCallback, useEffect, useRef, useState } from 'react';
import { DiscoveryModal } from './components/DiscoveryModal';
import { ElementInventory } from './components/ElementInventory';
import { EntityModal } from './components/EntityModal';
import { Grimoire } from './components/Grimoire';
import { LoadingScreen } from './components/LoadingScreen';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { Workspace } from './components/Workspace';
import { GameController } from './game/GameController';
import { GameContext, useMediaQuery } from './hooks/useGameProgress';
import { audio } from './services/AudioService';
import { createDefaultRepository, PersistenceService } from './services/PersistenceService';

type Status = 'loading' | 'ready' | 'error';

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

export default function App() {
  const [controller, setController] = useState<GameController | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [bootProgress, setBootProgress] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [grimoireOpen, setGrimoireOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const mobile = useMediaQuery('(max-width: 767px)');
  const searchRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const repo = await createDefaultRepository();
      const game = new GameController(new PersistenceService(repo));
      await game.init();
      if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
        (window as unknown as { __alchemania: GameController }).__alchemania = game;
      }
      setController(game);
      setStatus('ready');
    } catch (e) {
      console.error(e);
      setError('The grimoire could not be opened. Your browser may be blocking local storage.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Sound + motion settings, audio cues and accessibility notices.
  useEffect(() => {
    if (!controller) return;
    const apply = () => {
      const s = controller.getSettings();
      audio.configure({ enabled: s.sound, volume: s.volume, ambience: s.ambience });
      const root = document.documentElement;
      if (s.motion === 'system') delete root.dataset.motion;
      else root.dataset.motion = s.motion;
    };
    apply();
    const offs = [
      controller.subscribe(apply),
      controller.events.on('workspace', (e) => {
        if (e.reason === 'combine') audio.play(e.isNew ? 'discover' : 'combine');
      }),
      controller.events.on('achievement', () => setTimeout(() => audio.play('achievement'), 500)),
      controller.events.on('discovery', (d) => setNotice(`New discovery: ${d.element.name}. ${d.element.description}`)),
      controller.events.on('combine-known', (d) => setNotice(`Created ${d.element.name}.`)),
      controller.events.on('combine-failed', () => setNotice('Nothing happens. These elements do not combine.')),
      controller.events.on('notice', (n) => setNotice(n.message)),
    ];
    const flush = () => void controller.flush();
    const onVisibility = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      offs.forEach((o) => o());
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [controller]);

  const hint = useCallback(() => {
    if (!controller) return;
    audio.unlock();
    const h = controller.requestHint();
    audio.play('ui');
    if (!h) setNotice('No hidden recipe is within reach right now.');
  }, [controller]);

  // Global shortcuts.
  useEffect(() => {
    if (!controller) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping(e.target)) {
        e.preventDefault();
        if (controller.undo()) setNotice('Undone.');
        return;
      }
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'g') setGrimoireOpen(true);
      else if (e.key === 'h' && controller.getSettings().hints) hint();
      else if (e.key === '/') {
        e.preventDefault();
        if (mobile) setDrawerOpen(true);
        setTimeout(() => searchRef.current?.focus(), 50);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [controller, hint, mobile]);

  if (!controller) {
    return <LoadingScreen progress={0.05} error={status === 'error' ? error : null} onRetry={load} />;
  }

  return (
    <GameContext.Provider value={controller}>
      <div className="flex h-full flex-col overflow-hidden" onPointerDown={() => audio.unlock()}>
        <TopBar onGrimoire={() => setGrimoireOpen(true)} onSettings={() => setSettingsOpen(true)} onHint={hint} />
        <main className="relative flex min-h-0 flex-1">
          {!mobile && <ElementInventory variant="sidebar" searchRef={searchRef} />}
          <Workspace onBootProgress={setBootProgress} onReady={() => setSceneReady(true)} bottomInset={mobile ? 110 : 0} />
          {mobile && <ElementInventory variant="drawer" open={drawerOpen} onOpenChange={setDrawerOpen} searchRef={searchRef} />}
          {!sceneReady && <LoadingScreen progress={0.1 + bootProgress * 0.9} />}
        </main>
      </div>
      <DiscoveryModal mobile={mobile} />
      <EntityModal />
      <Grimoire open={grimoireOpen} onClose={() => setGrimoireOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <div className="sr-only" role="status" aria-live="polite">
        {notice}
      </div>
    </GameContext.Provider>
  );
}
