import Phaser from 'phaser';
import type { ElementDef } from '../data/types';
import { elementColor } from '../art/renderIcon';
import { ICON_TEXTURE_SIZE, textureKey } from '../scenes/BootScene';

export const ICON_DISPLAY = 74;

const hex = (c: string) => Phaser.Display.Color.HexStringToColor(c).color;

/** A draggable element token on the crafting canvas. */
export class ElementObject extends Phaser.GameObjects.Container {
  readonly uid: number;
  readonly element: ElementDef;
  readonly icon: Phaser.GameObjects.Image;
  readonly glow: Phaser.GameObjects.Image;
  readonly label: Phaser.GameObjects.Text;
  private readonly focusRing: Phaser.GameObjects.Graphics;
  private pulse?: Phaser.Tweens.Tween;
  selected = false;
  dragging = false;

  constructor(scene: Phaser.Scene, uid: number, element: ElementDef, x: number, y: number) {
    super(scene, x, y);
    this.uid = uid;
    this.element = element;
    const color = hex(elementColor(element));

    this.glow = scene.add.image(0, 0, 'glow').setTint(color).setAlpha(0).setScale(1.35).setBlendMode(Phaser.BlendModes.ADD);
    this.icon = scene.add.image(0, 0, textureKey(element.id)).setDisplaySize(ICON_DISPLAY, ICON_DISPLAY);
    this.label = scene.add
      .text(0, ICON_DISPLAY / 2 + 2, element.name, {
        fontFamily: '"Cormorant Garamond", Georgia, serif',
        fontSize: '15px',
        fontStyle: '600',
        color: '#e6dff5',
        align: 'center',
        stroke: '#09070d',
        strokeThickness: 4,
        resolution: Math.min(2, window.devicePixelRatio || 1),
      })
      .setOrigin(0.5, 0);
    this.focusRing = scene.add.graphics();
    this.focusRing.lineStyle(2, 0xd9b45f, 1).strokeCircle(0, 0, ICON_DISPLAY / 2 + 6).setVisible(false);

    this.add([this.glow, this.icon, this.label, this.focusRing]);
    this.setSize(ICON_DISPLAY, ICON_DISPLAY);

    const half = ICON_TEXTURE_SIZE / 2;
    this.icon.setInteractive({
      hitArea: new Phaser.Geom.Circle(half, half, half * 0.92),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      draggable: true,
      useHandCursor: true,
    });
    this.icon.setData('uid', uid);
    scene.add.existing(this);
  }

  setSelected(on: boolean, animate: boolean) {
    this.selected = on;
    this.pulse?.stop();
    this.pulse = undefined;
    if (on) {
      this.glow.setAlpha(0.75);
      if (animate) {
        this.pulse = this.scene.tweens.add({ targets: this.glow, alpha: 0.35, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    } else if (!this.dragging) {
      this.glow.setAlpha(0);
    }
  }

  setHighlight(on: boolean) {
    if (this.selected) return;
    this.glow.setAlpha(on ? 0.6 : 0);
    this.icon.setScale(on ? (ICON_DISPLAY / ICON_TEXTURE_SIZE) * 1.08 : ICON_DISPLAY / ICON_TEXTURE_SIZE);
  }

  setFocused(on: boolean) {
    this.focusRing.setVisible(on);
  }

  override destroy(fromScene?: boolean) {
    this.pulse?.stop();
    super.destroy(fromScene);
  }
}
