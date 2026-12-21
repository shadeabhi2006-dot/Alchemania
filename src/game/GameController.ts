import { ELEMENTS, ELEMENT_BY_ID, RECIPES, STARTER_IDS } from './data/content';
import type { ElementDef } from './data/types';
import { DiscoveryEngine, type DiscoveryRecord } from './engine/DiscoveryEngine';
import { EventBus } from './engine/EventBus';
import {
  ProgressionEngine,
  type AchievementDef,
  type AchievementState,
  type CategoryProgress,
  type Hint,
  type HintState,
  type Stats,
} from './engine/ProgressionEngine';
import { RecipeEngine } from './engine/RecipeEngine';
import { SummoningEngine, type SummoningEvent } from './engine/SummoningEngine';
import { WorkspaceModel, type WorkspaceItem } from './engine/WorkspaceModel';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import { SAVE_VERSION, type PersistenceService, type SaveData } from '../services/PersistenceService';

/** Distance (world px) under which a dropped element combines with another. */
export const COMBINE_RADIUS = 54;
/** Half the visual footprint of an element on the canvas, used for clamping. */
export const ITEM_HALF = 40;

export type WorkspaceReason = 'spawn' | 'combine' | 'undo' | 'clear' | 'restore' | 'move' | 'remove' | 'tidy' | 'nudge' | 'reset';

export interface GameEvents extends Record<string, unknown> {
  workspace: { reason: WorkspaceReason; addedUid?: number; at?: { x: number; y: number }; isNew?: boolean };
  discovery: { element: ElementDef; ingredients: string[]; isEntity: boolean };
  summon: SummoningEvent;
  'combine-failed': { uid: number; targetUid: number };
  'combine-known': { element: ElementDef };
  achievement: AchievementDef;
  notice: { message: string };
}

export interface GameSnapshot {
  ready: boolean;
  discovered: readonly string[];
  discoveredSet: ReadonlySet<string>;
  history: readonly DiscoveryRecord[];
  recent: string[];
  total: number;
  categoryProgress: CategoryProgress[];
  settings: Settings;
  achievements: ReadonlyMap<string, number>;
  stats: Stats;
  hint: Hint | null;
  hintAvailable: boolean;
  canUndo: boolean;
  workspaceCount: number;
  storage: string;
}

export type CombineOutcome =
  | { ok: true; resultId: string; isNew: boolean; item: WorkspaceItem }
  | { ok: false; reason: 'unknown' | 'missing' };

/**
 * The game's single source of truth. Owns the engines, the workspace model and
 * persistence. Phaser renders the workspace from it; React subscribes to snapshots.
 * Neither Phaser nor React is imported here.
 */
export class GameController {
  readonly events = new EventBus<GameEvents>();
  readonly recipes = new RecipeEngine(RECIPES);
  readonly discovery = new DiscoveryEngine(new Set(ELEMENTS.map((e) => e.id)), STARTER_IDS);
  readonly summoning = new SummoningEngine(ELEMENTS, this.recipes);
  readonly progression = new ProgressionEngine(ELEMENTS, this.recipes);
  readonly workspace = new WorkspaceModel();

  private settings: Settings = { ...DEFAULT_SETTINGS };
  private achievements = new Map<string, number>();
  private stats: Stats = { combinations: 0, failed: 0 };
  private hintState: HintState | null = null;
  private ready = false;
  private rawViewport = { width: 800, height: 600 };
  private bottomInset = 0;
  private listeners = new Set<() => void>();
  private snapshot: GameSnapshot | null = null;

  constructor(private readonly persistence: PersistenceService | null = null) {}

  // ---------- lifecycle ----------

  async init(): Promise<void> {
    const save = this.persistence ? await this.persistence.load() : null;
    if (save) this.applySave(save);
    this.ready = true;
    this.events.emit('workspace', { reason: 'restore' });
    this.changed(false);
  }

  private applySave(save: SaveData) {
    this.discovery.load(save.discovery);
    this.workspace.load({
      nextUid: save.workspace.nextUid,
      items: save.workspace.items.filter((i) => ELEMENT_BY_ID.has(i.elementId) && this.discovery.has(i.elementId)),
    });
    this.settings = { ...save.settings };
    this.achievements = new Map(save.achievements.map((a) => [a.id, a.unlockedAt]));
    this.stats = { ...save.stats };
    this.hintState = save.hint;
  }

  serialize(): SaveData {
    return {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      discovery: this.discovery.serialize(),
      workspace: this.workspace.serialize(),
      settings: { ...this.settings },
      achievements: [...this.achievements].map(([id, unlockedAt]): AchievementState => ({ id, unlockedAt })),
      stats: { ...this.stats },
      hint: this.hintState,
    };
  }

  async flush(): Promise<void> {
    await this.persistence?.flush();
  }

  /** Wipe all progress back to the four primal elements. Settings are kept. */
  async resetProgress(): Promise<void> {
    this.discovery.reset();
    this.workspace.load(undefined);
    this.achievements.clear();
    this.stats = { combinations: 0, failed: 0 };
    this.hintState = null;
    this.events.emit('workspace', { reason: 'reset' });
    this.changed();
    await this.flush();
  }

  // ---------- subscription (React) ----------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): GameSnapshot => {
    if (!this.snapshot) this.snapshot = this.buildSnapshot();
    return this.snapshot;
  };

  private buildSnapshot(): GameSnapshot {
    const set = new Set(this.discovery.ids());
    const craftable = this.progression.craftableNow(set);
    return {
      ready: this.ready,
      discovered: [...this.discovery.ids()],
      discoveredSet: set,
      history: [...this.discovery.getHistory()],
      recent: this.discovery.recent(8),
      total: ELEMENTS.length,
      categoryProgress: this.progression.categoryProgress(set),
      settings: { ...this.settings },
      achievements: new Map(this.achievements),
      stats: { ...this.stats },
      hint: this.settings.hints ? this.progression.describeHint(this.hintState, set) : null,
      hintAvailable: craftable.length > 0,
      canUndo: this.workspace.canUndo,
      workspaceCount: this.workspace.size,
      storage: this.persistence?.kind ?? 'none',
    };
  }

  private changed(save = true) {
    this.snapshot = null;
    for (const l of [...this.listeners]) l();
    if (save && this.ready && this.persistence) this.persistence.schedule(() => this.serialize());
  }

  // ---------- settings ----------

  getSettings(): Settings {
    return this.settings;
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    this.changed();
  }

  // ---------- workspace ----------

  setViewport(width: number, height: number): void {
    this.rawViewport = { width, height };
  }

  /** Space at the bottom covered by UI (the mobile drawer), kept free of elements. */
  setBottomInset(px: number): void {
    this.bottomInset = Math.max(0, px);
  }

  /** The usable canvas area. */
  get viewport() {
    return {
      width: Math.max(this.rawViewport.width, ITEM_HALF * 3),
      height: Math.max(this.rawViewport.height - this.bottomInset, ITEM_HALF * 3),
    };
  }

  getViewport() {
    return this.viewport;
  }

  clamp(x: number, y: number): { x: number; y: number } {
    const { width, height } = this.viewport;
    return {
      x: Math.min(Math.max(x, ITEM_HALF), width - ITEM_HALF),
      y: Math.min(Math.max(y, ITEM_HALF), height - ITEM_HALF),
    };
  }

  /** Place a discovered element on the canvas. Optionally combine if dropped on another. */
  spawn(elementId: string, x?: number, y?: number, combineOnDrop = false): WorkspaceItem | null {
    if (!this.discovery.has(elementId)) return null;
    const pos = x === undefined || y === undefined ? this.freeSpot() : this.clamp(x, y);
    const item = this.workspace.add(elementId, pos.x, pos.y);
    this.events.emit('workspace', { reason: 'spawn', addedUid: item.uid });
    this.changed();
    if (combineOnDrop) this.drop(item.uid);
    return item;
  }

  /** Duplicate an existing item next to it. */
  duplicate(uid: number): WorkspaceItem | null {
    const it = this.workspace.get(uid);
    if (!it) return null;
    const angle = Math.random() * Math.PI * 2;
    return this.spawn(it.elementId, it.x + Math.cos(angle) * 80, it.y + Math.sin(angle) * 80);
  }

  move(uid: number, x: number, y: number, reason: WorkspaceReason = 'move'): void {
    const pos = this.clamp(x, y);
    this.workspace.move(uid, pos.x, pos.y);
    if (reason !== 'move') this.events.emit('workspace', { reason });
    this.changed();
  }

  remove(uid: number): void {
    if (!this.workspace.remove(uid)) return;
    this.events.emit('workspace', { reason: 'remove' });
    this.changed();
  }

  /** Nearest other item within combine range of the given one. */
  findOverlap(uid: number): WorkspaceItem | null {
    const it = this.workspace.get(uid);
    if (!it) return null;
    let best: WorkspaceItem | null = null;
    let bestD = COMBINE_RADIUS;
    for (const other of this.workspace.list()) {
      if (other.uid === uid) continue;
      const d = Math.hypot(other.x - it.x, other.y - it.y);
      if (d < bestD) {
        best = other;
        bestD = d;
      }
    }
    return best;
  }

  /** Called when the player releases an item: combine with whatever is under it. */
  drop(uid: number): CombineOutcome | null {
    const target = this.findOverlap(uid);
    return target ? this.combine(uid, target.uid) : null;
  }

  combine(uidA: number, uidB: number): CombineOutcome {
    const a = this.workspace.get(uidA);
    const b = this.workspace.get(uidB);
    if (!a || !b || uidA === uidB) return { ok: false, reason: 'missing' };
    const ingredients = [a.elementId, b.elementId];
    const resultId = this.recipes.combine(...ingredients);

    if (!resultId) {
      this.stats.failed++;
      this.nudgeApart(a, b);
      this.events.emit('combine-failed', { uid: uidA, targetUid: uidB });
      this.checkAchievements();
      this.changed();
      return { ok: false, reason: 'unknown' };
    }

    this.stats.combinations++;
    const item = this.workspace.combine(a, b, resultId);
    const clamped = this.clamp(item.x, item.y);
    this.workspace.move(item.uid, clamped.x, clamped.y);
    const isNew = this.discovery.discover(resultId, ingredients);
    this.events.emit('workspace', { reason: 'combine', addedUid: item.uid, at: clamped, isNew });

    const element = ELEMENT_BY_ID.get(resultId)!;
    if (isNew) {
      if (this.hintState?.targetId === resultId) this.hintState = null;
      const isEntity = this.summoning.isEntity(resultId);
      this.events.emit('discovery', { element, ingredients, isEntity });
      const summon = this.summoning.summon(resultId, ingredients);
      if (summon) this.events.emit('summon', summon);
    } else {
      this.events.emit('combine-known', { element });
    }
    this.checkAchievements();
    this.changed();
    return { ok: true, resultId, isNew, item };
  }

  undo(): boolean {
    const entry = this.workspace.undo();
    if (!entry) return false;
    this.events.emit('workspace', { reason: 'undo' });
    this.changed();
    return true;
  }

  clearWorkspace(): void {
    if (this.workspace.size === 0) return;
    this.workspace.clear();
    this.events.emit('workspace', { reason: 'clear' });
    this.changed();
  }

  /** Arrange everything into a tidy grid, grouped by category. */
  tidy(): void {
    const items = this.workspace.list();
    if (items.length === 0) return;
    const order = new Map(ELEMENTS.map((e, i) => [e.id, i]));
    items.sort((p, q) => order.get(p.elementId)! - order.get(q.elementId)! || p.uid - q.uid);
    const cell = 104;
    const { width, height } = this.viewport;
    const cols = Math.max(1, Math.floor((width - 24) / cell));
    const rows = Math.ceil(items.length / cols);
    const gridW = Math.min(cols, items.length) * cell;
    const startX = (width - gridW) / 2 + cell / 2;
    const startY = Math.max(ITEM_HALF + 8, (height - rows * cell) / 2 + cell / 2);
    items.forEach((it, i) => {
      const p = this.clamp(startX + (i % cols) * cell, startY + Math.floor(i / cols) * cell);
      this.workspace.move(it.uid, p.x, p.y);
    });
    this.events.emit('workspace', { reason: 'tidy' });
    this.changed();
  }

  /** Place one of each starter element (used on first run and after reset). */
  seedStarters(): void {
    const { width, height } = this.viewport;
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.min(110, Math.min(width, height) / 3);
    STARTER_IDS.forEach((id, i) => {
      const a = (i / STARTER_IDS.length) * Math.PI * 2 - Math.PI / 2;
      const p = this.clamp(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      this.workspace.add(id, p.x, p.y);
    });
    this.events.emit('workspace', { reason: 'spawn' });
    this.changed();
  }

  private nudgeApart(a: WorkspaceItem, b: WorkspaceItem) {
    let dx = a.x - b.x;
    let dy = a.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) {
      dx = 1;
      dy = 0;
    } else {
      dx /= d;
      dy /= d;
    }
    const p = this.clamp(b.x + dx * (COMBINE_RADIUS + 26), b.y + dy * (COMBINE_RADIUS + 26));
    this.workspace.move(a.uid, p.x, p.y);
    this.events.emit('workspace', { reason: 'nudge' });
  }

  /** A spot near the centre that is not covered by another element. */
  freeSpot(): { x: number; y: number } {
    const { width, height } = this.viewport;
    const cx = width / 2;
    const cy = height / 2;
    const items = this.workspace.list();
    const isFree = (x: number, y: number) => items.every((i) => Math.hypot(i.x - x, i.y - y) > COMBINE_RADIUS + 20);
    for (let ring = 0; ring < 12; ring++) {
      const radius = ring * 70;
      const steps = Math.max(1, ring * 6);
      const offset = Math.random() * Math.PI * 2;
      for (let s = 0; s < steps; s++) {
        const a = offset + (s / steps) * Math.PI * 2;
        const p = this.clamp(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
        if (isFree(p.x, p.y)) return p;
      }
    }
    return this.clamp(cx + (Math.random() - 0.5) * 60, cy + (Math.random() - 0.5) * 60);
  }

  // ---------- hints & achievements ----------

  requestHint(): Hint | null {
    const set = new Set(this.discovery.ids());
    this.hintState = this.progression.nextHint(set, this.hintState);
    this.changed();
    return this.progression.describeHint(this.hintState, set);
  }

  dismissHint(): void {
    this.hintState = null;
    this.changed();
  }

  private checkAchievements() {
    const ctx = { discovered: new Set(this.discovery.ids()), stats: this.stats };
    for (const a of this.progression.evaluate(ctx, new Set(this.achievements.keys()))) {
      this.achievements.set(a.id, Date.now());
      this.events.emit('achievement', a);
    }
  }
}
