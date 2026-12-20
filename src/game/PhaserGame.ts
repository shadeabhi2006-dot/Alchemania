import Phaser from 'phaser';
import type { GameController } from './GameController';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';

/** Create the Phaser workspace inside a DOM element. */
export function createPhaserGame(parent: HTMLElement, controller: GameController): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    transparent: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: parent.clientWidth || 800,
      height: parent.clientHeight || 600,
    },
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    render: { antialias: true, roundPixels: false },
    input: { activePointers: 2 },
    fps: { target: 60, smoothStep: true },
    banner: false,
    audio: { noAudio: true },
    scene: [BootScene, GameScene],
    callbacks: {
      preBoot: (g) => g.registry.set('controller', controller),
    },
  } as Phaser.Types.Core.GameConfig);
  return game;
}

export function getGameScene(game: Phaser.Game | null): GameScene | null {
  if (!game) return null;
  const scene = game.scene.getScene('game') as GameScene | null;
  return scene && scene.sys.isActive() ? scene : null;
}
