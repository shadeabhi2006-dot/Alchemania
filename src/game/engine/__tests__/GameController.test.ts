import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { GameController } from '../../GameController';
import { IndexedDBRepository, MemoryRepository, PersistenceService } from '../../../services/PersistenceService';

function setup(repo = new MemoryRepository()) {
  const persistence = new PersistenceService(repo, null, 0);
  const game = new GameController(persistence);
  game.setViewport(1000, 800);
  return { game, persistence, repo };
}

describe('GameController', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(async () => {
    ctx = setup();
    await ctx.game.init();
  });

  it('starts with four elements', () => {
    expect(ctx.game.getSnapshot().discovered).toEqual(['fire', 'water', 'earth', 'air']);
  });

  it('combines two workspace items into a new discovery exactly once', () => {
    const { game } = ctx;
    const discoveries: string[] = [];
    game.events.on('discovery', (d) => discoveries.push(d.element.id));
    const a = game.spawn('fire', 100, 100)!;
    const b = game.spawn('earth', 300, 300)!;
    const out = game.combine(a.uid, b.uid);
    expect(out).toMatchObject({ ok: true, resultId: 'ash', isNew: true });
    expect(game.workspace.size).toBe(1);

    const c = game.spawn('fire', 100, 100)!;
    const d = game.spawn('earth', 300, 300)!;
    const again = game.combine(c.uid, d.uid);
    expect(again).toMatchObject({ ok: true, resultId: 'ash', isNew: false });
    expect(discoveries).toEqual(['ash']);
    expect(game.getSnapshot().discovered).toHaveLength(5);
  });

  it('fails gracefully on unknown combinations and keeps both items', () => {
    const { game } = ctx;
    const a = game.spawn('water', 200, 200)!;
    const b = game.spawn('water', 210, 200)!;
    expect(game.combine(a.uid, b.uid)).toEqual({ ok: false, reason: 'unknown' });
    expect(game.workspace.size).toBe(2);
    expect(game.findOverlap(a.uid)).toBeNull(); // nudged apart
  });

  it('combines on drop when an item lands on another', () => {
    const { game } = ctx;
    game.spawn('fire', 400, 400);
    const out = game.spawn('air', 410, 405, true);
    expect(out).not.toBeNull();
    expect(game.getSnapshot().discoveredSet.has('energy')).toBe(true);
  });

  it('cannot spawn undiscovered elements', () => {
    expect(ctx.game.spawn('demon', 10, 10)).toBeNull();
  });

  it('undoes the last combination and clears, keeping discoveries', () => {
    const { game } = ctx;
    const a = game.spawn('fire', 100, 100)!;
    const b = game.spawn('water', 300, 300)!;
    game.combine(a.uid, b.uid);
    expect(game.undo()).toBe(true);
    expect(game.workspace.list().map((i) => i.elementId).sort()).toEqual(['fire', 'water']);
    expect(game.getSnapshot().discoveredSet.has('energy')).toBe(true);

    game.clearWorkspace();
    expect(game.workspace.size).toBe(0);
    game.undo();
    expect(game.workspace.size).toBe(2);
  });

  it('summons entities with a special event', () => {
    const { game } = ctx;
    const summons: string[] = [];
    game.events.on('summon', (s) => summons.push(`${s.entity.name}:${s.entity.alignment}`));
    // Walk the shortest chain to Spirit.
    const chain: [string, string][] = [
      ['fire', 'fire'], ['fire', 'earth'], ['ash', 'air'], ['light', 'darkness'], ['earth', 'air'],
      ['star', 'dust'], ['fire', 'air'], ['energy', 'stardust'], ['magic', 'air'], ['spell', 'fire'],
      ['earth', 'earth'], ['darkness', 'air'], ['night', 'stone'], ['moon', 'light'], ['moonlight', 'ritual'],
    ];
    for (const [x, y] of chain) {
      const a = game.spawn(x, 100, 100);
      const b = game.spawn(y, 500, 500);
      expect(a && b, `${x}+${y}`).toBeTruthy();
      expect(game.combine(a!.uid, b!.uid).ok, `${x}+${y}`).toBe(true);
    }
    expect(summons).toEqual(['Spirit:neutral']);
  });

  it('gives hints only for craftable recipes and never the result name', () => {
    const hint = ctx.game.requestHint()!;
    expect(hint.level).toBe(1);
    expect(hint.ingredients).toHaveLength(1);
    expect(['fire', 'water', 'earth', 'air']).toContain(hint.ingredients[0]);
    const second = ctx.game.requestHint()!;
    expect(second.level).toBe(2);
    expect(second.targetId).toBe(hint.targetId);
    expect(ctx.game.recipes.combine(...second.ingredients)).toBe(hint.targetId);
  });

  it('unlocks achievements', async () => {
    const { game } = ctx;
    const got: string[] = [];
    game.events.on('achievement', (a) => got.push(a.id));
    const a = game.spawn('fire', 100, 100)!;
    const b = game.spawn('earth', 300, 300)!;
    game.combine(a.uid, b.uid);
    expect(got).toContain('first-spark');
  });
});

describe('persistence', () => {
  it('survives a reload through IndexedDB', async () => {
    const repo = new IndexedDBRepository();
    const first = setup(repo as unknown as MemoryRepository);
    await first.game.init();
    const a = first.game.spawn('fire', 100, 100)!;
    const b = first.game.spawn('earth', 300, 300)!;
    first.game.combine(a.uid, b.uid);
    first.game.spawn('water', 600, 600);
    first.game.updateSettings({ sound: false });
    await first.game.flush();

    const second = setup(repo as unknown as MemoryRepository);
    await second.game.init();
    const snap = second.game.getSnapshot();
    expect(snap.discoveredSet.has('ash')).toBe(true);
    expect(snap.settings.sound).toBe(false);
    expect(second.game.workspace.list().map((i) => i.elementId).sort()).toEqual(['ash', 'water']);
    expect(snap.history.find((h) => h.id === 'ash')?.ingredients).toEqual(['fire', 'earth']);
  });

  it('resets progress', async () => {
    const { game, repo } = setup();
    await game.init();
    const a = game.spawn('fire', 100, 100)!;
    const b = game.spawn('earth', 300, 300)!;
    game.combine(a.uid, b.uid);
    await game.resetProgress();
    expect(game.getSnapshot().discovered).toHaveLength(4);
    expect(repo.data?.discovery.discovered).toHaveLength(4);
  });
});
