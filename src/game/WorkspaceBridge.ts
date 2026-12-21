import type Phaser from 'phaser';
import type { GameController } from './GameController';
import { getGameScene } from './PhaserGame';

/**
 * Lets DOM UI (the inventory) hand elements to the Phaser canvas without
 * React needing to know about Phaser internals.
 */
class WorkspaceBridge {
  el: HTMLElement | null = null;
  game: Phaser.Game | null = null;
  controller: GameController | null = null;

  scene() {
    return getGameScene(this.game);
  }

  isOverWorkspace(clientX: number, clientY: number): boolean {
    if (!this.el) return false;
    const r = this.el.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return false;
    // Ignore drops on overlays sitting above the canvas (toolbar, drawer…).
    const top = document.elementFromPoint(clientX, clientY);
    return !!top && (top.tagName === 'CANVAS' || top === this.el);
  }

  /** Drop an element at a screen position. Returns false if not over the canvas. */
  dropAt(elementId: string, clientX: number, clientY: number): boolean {
    if (!this.el || !this.controller || !this.isOverWorkspace(clientX, clientY)) return false;
    const r = this.el.getBoundingClientRect();
    return !!this.controller.spawn(elementId, clientX - r.left, clientY - r.top, true);
  }
}

export const workspaceBridge = new WorkspaceBridge();
