import Phaser from 'phaser';
import { ELEMENT_BY_ID } from '../data/content';
import { ALIGNMENT_COLORS, elementColor } from '../art/renderIcon';
import { COMBINE_RADIUS, type GameController, type GameEvents } from '../GameController';
import { ElementObject } from '../objects/ElementObject';
import { prefersReducedMotion } from '../settings';
import { audio } from '../../services/AudioService';

const hex = (c: string) => Phaser.Display.Color.HexStringToColor(c).color;
const TRASH_RADIUS = 40;
const DOUBLE_TAP_MS = 320;

/**
 * The crafting canvas. Renders the controller's workspace model and turns
 * pointer and keyboard input into controller calls. Holds no game rules.
 */
export class GameScene extends Phaser.Scene {
  private controller!: GameController;
  private objects = new Map<number, ElementObject>();
  private selectedUid: number | null = null;
  private focusedUid: number | null = null;
  private hoverTarget: ElementObject | null = null;
  private dragOffset = { x: 0, y: 0 };
  private lastTap = { uid: -1, time: 0 };
  private lastDragEnd = { uid: -1, time: 0 };
  private sigil!: Phaser.GameObjects.Graphics;
  private trash!: Phaser.GameObjects.Container;
  private trashBg!: Phaser.GameObjects.Graphics;
  private motes?: Phaser.GameObjects.Particles.ParticleEmitter;
  private burst!: Phaser.GameObjects.Particles.ParticleEmitter;
  private unsubscribers: (() => void)[] = [];
  private reduced = false;

  constructor() {
    super('game');
  }

  create() {
    this.controller = this.registry.get('controller') as GameController;
    this.reduced = prefersReducedMotion(this.controller.getSettings().motion);
    this.input.dragDistanceThreshold = 6;

    this.sigil = this.add.graphics().setDepth(-10);
    this.createAmbience();
    this.createTrash();
    this.burst = this.add.particles(0, 0, 'spark', {
      emitting: false,
      speed: { min: 60, max: 240 },
      lifespan: { min: 380, max: 820 },
      scale: { start: 0.55, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
    }).setDepth(50);

    this.scale.on('resize', this.onResize, this);
    this.onResize();

    const { events } = this.controller;
    this.unsubscribers.push(
      events.on('workspace', (e) => this.reconcile(e)),
      events.on('combine-failed', (e) => this.onFail(e)),
      events.on('summon', (s) => this.summonEffect(s.entity.alignment)),
    );
    const cleanup = () => {
      this.unsubscribers.forEach((u) => u());
      this.unsubscribers = [];
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);

    this.input.on('dragstart', this.onDragStart, this);
    this.input.on('drag', this.onDrag, this);
    this.input.on('dragend', this.onDragEnd, this);
    this.input.on('gameobjectup', this.onTap, this);
    this.input.on('pointerup', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) this.select(null);
    });
    this.input.on('pointerdown', () => audio.unlock());

    if (this.controller.workspace.size === 0 && this.controller.getSnapshot().stats.combinations === 0) {
      this.controller.seedStarters();
    } else {
      this.reconcile({ reason: 'restore' });
    }
    this.game.events.emit('scene-ready');
  }

  // ---------- settings ----------

  applySettings() {
    this.reduced = prefersReducedMotion(this.controller.getSettings().motion);
    if (this.motes) this.motes.emitting = !this.reduced;
  }

  private dur(ms: number) {
    return this.reduced ? 0 : ms;
  }

  // ---------- layout ----------

  onResize() {
    const { width, height } = this.scale;
    this.controller.setViewport(width, height);
    this.drawSigil();
    this.trash.setPosition(width / 2, this.controller.getViewport().height - TRASH_RADIUS - 18);
    this.motes?.setPosition(0, 0);
    this.motes?.updateConfig({ x: { min: 0, max: width }, y: { min: 0, max: height } });
    // Keep everything on-screen after a resize.
    for (const it of this.controller.workspace.list()) {
      const p = this.controller.clamp(it.x, it.y);
      if (p.x !== it.x || p.y !== it.y) this.controller.workspace.move(it.uid, p.x, p.y);
      this.objects.get(it.uid)?.setPosition(p.x, p.y);
    }
  }

  private drawSigil() {
    const { width, height } = this.scale;
    const g = this.sigil;
    g.clear();
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.min(width, height) * 0.36;
    g.lineStyle(1, 0x8a6fd1, 0.12).strokeCircle(0, 0, r);
    g.lineStyle(1, 0xd9b45f, 0.08).strokeCircle(0, 0, r * 0.82);
    g.lineStyle(1, 0x8a6fd1, 0.06).strokeCircle(0, 0, r * 1.18);
    // Hexagram and rune ticks.
    const tri = (rot: number) => {
      const pts = [0, 1, 2].map((i) => new Phaser.Math.Vector2(Math.cos(rot + (i * Math.PI * 2) / 3) * r * 0.82, Math.sin(rot + (i * Math.PI * 2) / 3) * r * 0.82));
      g.lineStyle(1, 0xd9b45f, 0.06).strokePoints(pts, true);
    };
    tri(-Math.PI / 2);
    tri(Math.PI / 2);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const len = i % 3 === 0 ? 10 : 4;
      g.lineStyle(1, 0xb996f2, 0.12).lineBetween(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * (r + len), Math.sin(a) * (r + len));
    }
    g.setPosition(cx, cy);
  }

  private createAmbience() {
    const { width, height } = this.scale;
    this.motes = this.add.particles(0, 0, 'spark', {
      x: { min: 0, max: width },
      y: { min: 0, max: height },
      lifespan: 9000,
      speedY: { min: -14, max: -4 },
      speedX: { min: -6, max: 6 },
      scale: { start: 0.12, end: 0.02 },
      alpha: { start: 0, end: 0.5, ease: 'Sine.easeInOut' },
      tint: [0xb996f2, 0xd9b45f, 0x86d8d1],
      frequency: 450,
      blendMode: Phaser.BlendModes.ADD,
    }).setDepth(-5);
    this.motes.emitting = !this.reduced;
  }

  private createTrash() {
    this.trashBg = this.add.graphics();
    const icon = this.add.graphics();
    icon.lineStyle(2, 0xe0475f, 0.9);
    icon.strokeRect(-9, -6, 18, 20);
    icon.lineBetween(-13, -10, 13, -10);
    icon.strokeRect(-4, -14, 8, 4);
    icon.lineBetween(-3, -2, -3, 10);
    icon.lineBetween(3, -2, 3, 10);
    const label = this.add
      .text(0, TRASH_RADIUS + 6, 'Banish', { fontFamily: 'Cinzel, serif', fontSize: '11px', color: '#e0475f' })
      .setOrigin(0.5, 0);
    this.trash = this.add.container(0, 0, [this.trashBg, icon, label]).setDepth(40).setVisible(false).setAlpha(0);
    this.drawTrash(false);
  }

  private drawTrash(active: boolean) {
    this.trashBg.clear();
    this.trashBg.fillStyle(0x1a0c12, active ? 0.95 : 0.75).fillCircle(0, 0, TRASH_RADIUS);
    this.trashBg.lineStyle(active ? 3 : 1.5, 0xe0475f, active ? 1 : 0.6).strokeCircle(0, 0, TRASH_RADIUS);
  }

  private overTrash(x: number, y: number) {
    return this.trash.visible && Phaser.Math.Distance.Between(x, y, this.trash.x, this.trash.y) < TRASH_RADIUS + 12;
  }

  // ---------- reconciliation ----------

  private reconcile(e: GameEvents['workspace']) {
    const items = this.controller.workspace.list();
    const live = new Set(items.map((i) => i.uid));

    for (const [uid, obj] of this.objects) {
      if (live.has(uid)) continue;
      this.objects.delete(uid);
      if (this.selectedUid === uid) this.selectedUid = null;
      if (this.focusedUid === uid) this.focusedUid = null;
      this.disposeObject(obj, e);
    }

    for (const it of items) {
      let obj = this.objects.get(it.uid);
      if (!obj) {
        const el = ELEMENT_BY_ID.get(it.elementId);
        if (!el) continue;
        obj = new ElementObject(this, it.uid, el, it.x, it.y);
        this.objects.set(it.uid, obj);
        this.introduce(obj, e, it.uid === e.addedUid);
      } else if (!obj.dragging && (obj.x !== it.x || obj.y !== it.y)) {
        this.settle(obj);
        if (this.reduced || e.reason === 'restore') obj.setPosition(it.x, it.y);
        else this.tweens.add({ targets: obj, x: it.x, y: it.y, duration: e.reason === 'tidy' ? 380 : 200, ease: 'Cubic.easeOut' });
      }
    }

    if (e.reason === 'combine' && e.at && e.addedUid !== undefined) {
      const added = this.controller.workspace.get(e.addedUid);
      const el = added && ELEMENT_BY_ID.get(added.elementId);
      if (el) this.combineEffect(e.at.x, e.at.y, elementColor(el), !!e.isNew);
    }
    this.refreshFocus();
  }

  /** Stop any running tween on an object and snap it to its resting look. */
  private settle(obj: ElementObject) {
    this.tweens.killTweensOf(obj);
    obj.setScale(1).setAlpha(1).setAngle(0);
  }

  private introduce(obj: ElementObject, e: GameEvents['workspace'], isResult: boolean) {
    if (this.reduced) return;
    if (isResult && e.reason === 'combine') {
      obj.setScale(0.2).setAlpha(0);
      this.tweens.add({ targets: obj, scale: 1, alpha: 1, duration: 360, ease: 'Back.easeOut', delay: 120 });
      return;
    }
    if (e.reason === 'restore') {
      obj.setAlpha(0);
      this.tweens.add({ targets: obj, alpha: 1, duration: 300 });
      return;
    }
    obj.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: obj, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
  }

  private disposeObject(obj: ElementObject, e: GameEvents['workspace']) {
    this.tweens.killTweensOf(obj);
    if (this.reduced) {
      obj.destroy();
      return;
    }
    obj.disableInteractive();
    obj.icon.disableInteractive();
    if (e.reason === 'combine' && e.at) {
      this.tweens.add({
        targets: obj,
        x: e.at.x,
        y: e.at.y,
        scale: 0.4,
        alpha: 0,
        duration: 180,
        ease: 'Cubic.easeIn',
        onComplete: () => obj.destroy(),
      });
    } else if (e.reason === 'remove') {
      this.burst.setParticleTint(0xe0475f);
      this.burst.explode(12, obj.x, obj.y);
      this.tweens.add({ targets: obj, scale: 0.2, alpha: 0, angle: 40, duration: 220, onComplete: () => obj.destroy() });
    } else {
      this.tweens.add({ targets: obj, scale: 0.7, alpha: 0, duration: 200, delay: Math.random() * 120, onComplete: () => obj.destroy() });
    }
  }

  // ---------- effects ----------

  private combineEffect(x: number, y: number, color: string, isNew: boolean) {
    if (this.reduced) return;
    const tint = hex(color);
    this.burst.setParticleTint(tint);
    this.burst.explode(isNew ? 42 : 16, x, y);
    const ring = this.add.image(x, y, 'ring').setTint(tint).setScale(0.3).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(49);
    this.tweens.add({ targets: ring, scale: isNew ? 2.2 : 1.3, alpha: 0, duration: isNew ? 700 : 420, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    if (isNew) {
      const flash = this.add.image(x, y, 'glow').setTint(tint).setScale(0.5).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(48);
      this.tweens.add({ targets: flash, scale: 2.4, alpha: 0, duration: 600, onComplete: () => flash.destroy() });
    }
  }

  private summonEffect(alignment: keyof typeof ALIGNMENT_COLORS) {
    if (this.reduced) return;
    const { width, height } = this.scale;
    const tint = hex(ALIGNMENT_COLORS[alignment]);
    const cx = width / 2;
    const cy = height / 2;
    const g = this.add.graphics().setDepth(60).setPosition(cx, cy).setBlendMode(Phaser.BlendModes.ADD);
    const r = Math.min(width, height) * 0.3;
    g.lineStyle(2, tint, 0.9).strokeCircle(0, 0, r);
    g.lineStyle(1, tint, 0.6).strokeCircle(0, 0, r * 0.8);
    for (let i = 0; i < 5; i++) {
      const a1 = -Math.PI / 2 + (i * 2 * Math.PI * 2) / 5;
      const a2 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI * 2) / 5;
      g.lineBetween(Math.cos(a1) * r * 0.8, Math.sin(a1) * r * 0.8, Math.cos(a2) * r * 0.8, Math.sin(a2) * r * 0.8);
    }
    g.setScale(0.2).setAlpha(0);
    this.tweens.add({ targets: g, scale: 1, alpha: 1, angle: 90, duration: 700, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: g, alpha: 0, scale: 1.3, duration: 600, delay: 900, onComplete: () => g.destroy() });
    this.burst.setParticleTint(tint);
    this.burst.explode(60, cx, cy);
  }

  private onFail(e: GameEvents['combine-failed']) {
    audio.play('fail');
    const target = this.objects.get(e.targetUid);
    if (!target || this.reduced) return;
    this.tweens.add({ targets: target, x: target.x + 5, duration: 45, yoyo: true, repeat: 3 });
    this.burst.setParticleTint(0x6b5a80);
    this.burst.explode(8, target.x, target.y);
  }

  // ---------- pointer interaction ----------

  private objectFor(go: Phaser.GameObjects.GameObject): ElementObject | undefined {
    const uid = go.getData?.('uid') as number | undefined;
    return uid === undefined ? undefined : this.objects.get(uid);
  }

  private onDragStart(pointer: Phaser.Input.Pointer, go: Phaser.GameObjects.GameObject) {
    const obj = this.objectFor(go);
    if (!obj) return;
    obj.dragging = true;
    this.settle(obj);
    this.dragOffset = { x: pointer.worldX - obj.x, y: pointer.worldY - obj.y };
    this.children.bringToTop(obj);
    obj.setDepth(10);
    obj.glow.setAlpha(0.45);
    if (!this.reduced) this.tweens.add({ targets: obj, scale: 1.12, duration: 120 });
    this.select(null);
    this.trash.setVisible(true);
    this.tweens.add({ targets: this.trash, alpha: 1, duration: this.dur(150) });
    audio.play('pickup');
  }

  private onDrag(pointer: Phaser.Input.Pointer, go: Phaser.GameObjects.GameObject) {
    const obj = this.objectFor(go);
    if (!obj) return;
    const p = this.controller.clamp(pointer.worldX - this.dragOffset.x, pointer.worldY - this.dragOffset.y);
    obj.setPosition(p.x, p.y);
    this.drawTrash(this.overTrash(pointer.worldX, pointer.worldY));

    let best: ElementObject | null = null;
    let bestD = COMBINE_RADIUS;
    for (const other of this.objects.values()) {
      if (other === obj) continue;
      const d = Phaser.Math.Distance.Between(other.x, other.y, obj.x, obj.y);
      if (d < bestD) {
        best = other;
        bestD = d;
      }
    }
    if (best !== this.hoverTarget) {
      this.hoverTarget?.setHighlight(false);
      best?.setHighlight(true);
      this.hoverTarget = best;
    }
  }

  private onDragEnd(pointer: Phaser.Input.Pointer, go: Phaser.GameObjects.GameObject) {
    const obj = this.objectFor(go);
    this.hoverTarget?.setHighlight(false);
    this.hoverTarget = null;
    this.tweens.add({ targets: this.trash, alpha: 0, duration: this.dur(150), onComplete: () => this.trash.setVisible(false) });
    if (!obj) return;
    obj.dragging = false;
    this.lastDragEnd = { uid: obj.uid, time: this.time.now };
    obj.setDepth(0);
    obj.glow.setAlpha(0);
    if (!this.reduced) this.tweens.add({ targets: obj, scale: 1, duration: 120 });

    if (this.overTrash(pointer.worldX, pointer.worldY)) {
      this.trash.setVisible(false);
      audio.play('banish');
      this.controller.remove(obj.uid);
      return;
    }
    this.controller.move(obj.uid, obj.x, obj.y);
    const out = this.controller.drop(obj.uid);
    if (!out) audio.play('drop');
  }

  private onTap(_pointer: Phaser.Input.Pointer, go: Phaser.GameObjects.GameObject) {
    const obj = this.objectFor(go);
    if (!obj || obj.dragging) return;
    const now = this.time.now;
    if (this.lastDragEnd.uid === obj.uid && now - this.lastDragEnd.time < 80) return;
    if (this.lastTap.uid === obj.uid && now - this.lastTap.time < DOUBLE_TAP_MS) {
      this.lastTap = { uid: -1, time: 0 };
      this.select(null);
      this.controller.duplicate(obj.uid);
      audio.play('select');
      return;
    }
    this.lastTap = { uid: obj.uid, time: now };
    this.activate(obj.uid);
  }

  /** Tap/Enter behaviour: select, or combine with the current selection. */
  private activate(uid: number) {
    if (this.selectedUid === null) {
      this.select(uid);
      audio.play('select');
    } else if (this.selectedUid === uid) {
      this.select(null);
    } else {
      const first = this.selectedUid;
      this.select(null);
      const out = this.controller.combine(first, uid);
      if (out.ok) this.focusedUid = this.focusedUid === null ? null : out.item.uid;
    }
  }

  private select(uid: number | null) {
    if (this.selectedUid !== null) this.objects.get(this.selectedUid)?.setSelected(false, false);
    this.selectedUid = uid;
    if (uid !== null) this.objects.get(uid)?.setSelected(true, !this.reduced);
  }

  // ---------- keyboard interaction (driven by the React wrapper) ----------

  private ordered(): ElementObject[] {
    return [...this.objects.values()].sort((a, b) => a.y - b.y || a.x - b.x);
  }

  private refreshFocus() {
    for (const o of this.objects.values()) o.setFocused(o.uid === this.focusedUid);
  }

  private announce(message: string) {
    this.controller.events.emit('notice', { message });
  }

  focusStep(delta: number) {
    const list = this.ordered();
    if (list.length === 0) {
      this.focusedUid = null;
      this.announce('The workspace is empty. Add elements from the collection.');
      return;
    }
    const idx = list.findIndex((o) => o.uid === this.focusedUid);
    const next = list[(idx + delta + list.length) % list.length];
    this.focusedUid = next.uid;
    this.refreshFocus();
    const sel = this.selectedUid !== null ? this.objects.get(this.selectedUid)?.element.name : null;
    this.announce(`${next.element.name}, ${list.indexOf(next) + 1} of ${list.length}${sel ? `. Selected: ${sel}` : ''}`);
  }

  blurFocus() {
    this.focusedUid = null;
    this.refreshFocus();
  }

  activateFocused() {
    if (this.focusedUid === null) return this.focusStep(1);
    const obj = this.objects.get(this.focusedUid);
    if (!obj) return;
    const wasSelected = this.selectedUid;
    this.activate(this.focusedUid);
    if (wasSelected === null && this.selectedUid !== null) this.announce(`${obj.element.name} selected. Choose another element to combine.`);
  }

  removeFocused() {
    if (this.focusedUid === null) return;
    const name = this.objects.get(this.focusedUid)?.element.name;
    this.controller.remove(this.focusedUid);
    this.announce(`${name} banished from the workspace.`);
    this.focusStep(0);
  }

  duplicateFocused() {
    if (this.focusedUid === null) return;
    const copy = this.controller.duplicate(this.focusedUid);
    if (copy) this.announce(`${ELEMENT_BY_ID.get(copy.elementId)?.name} duplicated.`);
  }

  moveFocused(dx: number, dy: number) {
    if (this.focusedUid === null) return;
    const it = this.controller.workspace.get(this.focusedUid);
    if (!it) return;
    this.controller.move(it.uid, it.x + dx, it.y + dy, 'nudge');
  }

  cancelSelection() {
    this.select(null);
  }
}
