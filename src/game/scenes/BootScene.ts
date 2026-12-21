import Phaser from 'phaser';
import { ELEMENTS } from '../data/content';
import { iconBase64Url } from '../art/renderIcon';

export const ICON_TEXTURE_SIZE = 160;
export const textureKey = (id: string) => `el:${id}`;

/** Rasterises every element icon and the effect textures, then starts the workspace. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    for (const el of ELEMENTS) {
      this.load.svg(textureKey(el.id), iconBase64Url(el), { width: ICON_TEXTURE_SIZE, height: ICON_TEXTURE_SIZE });
    }
    this.load.on('progress', (v: number) => this.game.events.emit('boot-progress', v));
  }

  create() {
    this.makeSoftCircle('spark', 32, [
      [0, 'rgba(255,255,255,1)'],
      [0.35, 'rgba(255,255,255,0.6)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    this.makeSoftCircle('glow', 128, [
      [0, 'rgba(255,255,255,0.9)'],
      [0.45, 'rgba(255,255,255,0.35)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    this.makeRing('ring', 128, 3);
    this.scene.start('game');
  }

  private makeSoftCircle(key: string, size: number, stops: [number, string][]) {
    const tex = this.textures.createCanvas(key, size, size);
    if (!tex) return;
    const ctx = tex.getContext();
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [o, c] of stops) grad.addColorStop(o, c);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  }

  private makeRing(key: string, size: number, width: number) {
    const tex = this.textures.createCanvas(key, size, size);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.strokeStyle = 'white';
    ctx.lineWidth = width;
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - width - 8, 0, Math.PI * 2);
    ctx.stroke();
    tex.refresh();
  }
}
