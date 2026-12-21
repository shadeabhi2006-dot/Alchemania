import { describe, expect, it } from 'vitest';
import { ELEMENTS, RECIPES, STARTER_IDS } from '../../data/content';
import { CATEGORIES } from '../../data/types';
import { validateContent } from '../validateContent';

describe('content registry', () => {
  const report = validateContent(ELEMENTS, RECIPES);

  it('has exactly 100 entries with the required category split', () => {
    expect(ELEMENTS).toHaveLength(100);
    for (const c of CATEGORIES) {
      expect(ELEMENTS.filter((e) => e.category === c.id), c.id).toHaveLength(c.expected);
    }
  });

  it('starts with exactly Fire, Water, Earth and Air', () => {
    expect([...STARTER_IDS].sort()).toEqual(['air', 'earth', 'fire', 'water']);
  });

  it('passes validation with no errors', () => {
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
  });

  it('can reach all 96 locked entries from the starters', () => {
    const locked = ELEMENTS.filter((e) => !e.starter);
    expect(locked).toHaveLength(96);
    for (const e of locked) expect(report.depth.has(e.id), `${e.id} unreachable`).toBe(true);
  });

  it('gives every entity an alignment, rarity and lore', () => {
    const entities = ELEMENTS.filter((e) => e.category === 'entities');
    expect(entities).toHaveLength(20);
    for (const e of entities) {
      expect(['benevolent', 'malevolent', 'neutral']).toContain(e.alignment);
      expect(e.lore && e.lore.length).toBeGreaterThan(40);
    }
    for (const a of ['benevolent', 'malevolent', 'neutral']) {
      expect(entities.some((e) => e.alignment === a), a).toBe(true);
    }
  });

  it('references only existing elements in every recipe', () => {
    const ids = new Set(ELEMENTS.map((e) => e.id));
    for (const r of RECIPES) for (const id of [...r.ingredients, r.result]) expect(ids.has(id), id).toBe(true);
  });
});

import { hasGlyph, iconSvg } from '../../art/renderIcon';

describe('element art', () => {
  it('has an original glyph for every element (no missing assets)', () => {
    const missing = ELEMENTS.filter((e) => !hasGlyph(e.id)).map((e) => e.id);
    expect(missing).toEqual([]);
    for (const e of ELEMENTS) expect(iconSvg(e)).toContain('<svg');
  });
});
