import { describe, expect, it } from 'vitest';
import { RECIPES } from '../../data/content';
import { RecipeEngine, recipeKey } from '../RecipeEngine';
import { validateContent } from '../validateContent';

describe('RecipeEngine', () => {
  const engine = new RecipeEngine(RECIPES);

  it('is order independent', () => {
    expect(engine.combine('fire', 'earth')).toBe('ash');
    expect(engine.combine('earth', 'fire')).toBe('ash');
    expect(recipeKey(['b', 'a'])).toBe(recipeKey(['a', 'b']));
  });

  it('implements the design examples that exist in the registry', () => {
    const cases: [string, string, string][] = [
      ['fire', 'earth', 'ash'],
      ['earth', 'air', 'dust'],
      ['ash', 'earth', 'bone'],
      ['moonlight', 'flower', 'moonflower'],
      ['spirit', 'darkness', 'wraith'],
      ['spirit', 'light', 'guardian'],
      ['wraith', 'curse', 'banshee'],
      ['ritual', 'blood', 'summoning-circle'],
      ['summoning-circle', 'spirit', 'familiar'],
      ['summoning-circle', 'darkness', 'demon'],
    ];
    for (const [a, b, r] of cases) expect(engine.combine(a, b), `${a}+${b}`).toBe(r);
  });

  it('returns null for unknown combinations', () => {
    expect(engine.combine('water', 'water')).toBeNull();
    expect(engine.combine('fire')).toBeNull();
    expect(engine.combine('nonsense', 'fire')).toBeNull();
  });

  it('supports recipes with more than two ingredients', () => {
    const e = new RecipeEngine([{ ingredients: ['a', 'b', 'c'], result: 'd' }]);
    expect(e.combine('c', 'a', 'b')).toBe('d');
    expect(e.combine('a', 'b')).toBeNull();
  });

  it('detects conflicting and duplicate recipes', () => {
    const report = validateContent(
      [
        { id: 'a', name: 'A', category: 'primal', rarity: 'common', description: 'x', starter: true },
        { id: 'b', name: 'B', category: 'primal', rarity: 'common', description: 'x' },
        { id: 'c', name: 'C', category: 'primal', rarity: 'common', description: 'x' },
      ],
      [
        { ingredients: ['a', 'a'], result: 'b' },
        { ingredients: ['a', 'a'], result: 'c' },
        { ingredients: ['a', 'b'], result: 'c' },
        { ingredients: ['b', 'a'], result: 'c' },
      ],
    );
    expect(report.errors.some((e) => e.startsWith('Conflicting recipe a+a'))).toBe(true);
    expect(report.errors.some((e) => e.startsWith('Duplicate recipe: a+b'))).toBe(true);
  });
});
