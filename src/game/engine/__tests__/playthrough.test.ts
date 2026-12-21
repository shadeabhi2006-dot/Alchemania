import { describe, expect, it } from 'vitest';
import { GameController } from '../../GameController';
import { ELEMENTS } from '../../data/content';

describe('full playthrough', () => {
  it('discovers all 100 entries through real combinations, each notified once', async () => {
    const game = new GameController();
    game.setViewport(1200, 900);
    await game.init();
    const discoveries: string[] = [];
    const summons: string[] = [];
    const achievements: string[] = [];
    game.events.on('discovery', (d) => discoveries.push(d.element.id));
    game.events.on('summon', (s) => summons.push(s.entity.id));
    game.events.on('achievement', (a) => achievements.push(a.id));

    // Repeatedly craft anything craftable until nothing new appears.
    for (let guard = 0; guard < 200; guard++) {
      const options = game.progression.craftableNow(game.getSnapshot().discoveredSet);
      if (options.length === 0) break;
      for (const o of options) {
        const a = game.spawn(o.ingredients[0], 100, 100)!;
        const b = game.spawn(o.ingredients[1], 600, 600)!;
        expect(game.combine(a.uid, b.uid)).toMatchObject({ ok: true, resultId: o.result, isNew: true });
        game.clearWorkspace();
      }
    }

    const snap = game.getSnapshot();
    expect(snap.discovered).toHaveLength(100);
    expect(discoveries).toHaveLength(96);
    expect(new Set(discoveries).size).toBe(96);
    expect(summons.sort()).toEqual(ELEMENTS.filter((e) => e.category === 'entities').map((e) => e.id).sort());
    expect(achievements).toContain('veil-walker');
    expect(achievements).toContain('pact-of-shadows');
    expect(achievements).toContain('light-bearer');
    expect(game.requestHint()).toBeNull();
  });
});
