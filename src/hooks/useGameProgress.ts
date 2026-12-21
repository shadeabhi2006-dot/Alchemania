import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { GameController, GameSnapshot } from '../game/GameController';

export const GameContext = createContext<GameController | null>(null);

export function useGame(): GameController {
  const game = useContext(GameContext);
  if (!game) throw new Error('useGame must be used inside <GameContext.Provider>');
  return game;
}

/** Re-renders whenever the controller's state changes. */
export function useGameProgress(): GameSnapshot {
  const game = useGame();
  return useSyncExternalStore(game.subscribe, game.getSnapshot);
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [query]);
  return matches;
}
