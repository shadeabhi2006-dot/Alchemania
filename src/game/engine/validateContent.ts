import type { ElementDef, RecipeDef } from '../data/types';
import { CATEGORIES } from '../data/types';
import { RecipeEngine } from './RecipeEngine';

export interface ValidationReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  /** Minimum combination depth for each element (starters = 0). */
  depth: Map<string, number>;
  unreachable: string[];
}

/** Breadth-first fixpoint: which elements can be produced from the starters? */
export function computeReachability(starters: readonly string[], recipes: readonly RecipeDef[]) {
  const depth = new Map<string, number>(starters.map((s) => [s, 0]));
  let changed = true;
  while (changed) {
    changed = false;
    for (const r of recipes) {
      if (!r.ingredients.every((i) => depth.has(i))) continue;
      const d = Math.max(...r.ingredients.map((i) => depth.get(i)!)) + 1;
      const current = depth.get(r.result);
      if (current === undefined || d < current) {
        depth.set(r.result, d);
        changed = true;
      }
    }
  }
  return depth;
}

export function validateContent(elements: readonly ElementDef[], recipes: readonly RecipeDef[]): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();

  for (const e of elements) {
    if (ids.has(e.id)) errors.push(`Duplicate element id: ${e.id}`);
    if (names.has(e.name.toLowerCase())) errors.push(`Duplicate element name: ${e.name}`);
    ids.add(e.id);
    names.add(e.name.toLowerCase());
    if (!e.description) errors.push(`Element ${e.id} has no description`);
    if (e.category === 'entities') {
      if (!e.alignment) errors.push(`Entity ${e.id} has no alignment`);
      if (!e.lore) errors.push(`Entity ${e.id} has no lore`);
    } else if (e.alignment) {
      errors.push(`Non-entity ${e.id} has an alignment`);
    }
  }

  for (const c of CATEGORIES) {
    const n = elements.filter((e) => e.category === c.id).length;
    if (n !== c.expected) errors.push(`Category ${c.id} has ${n} entries, expected ${c.expected}`);
  }

  const starters = elements.filter((e) => e.starter).map((e) => e.id);
  for (const r of recipes) {
    if (r.ingredients.length < 2) errors.push(`Recipe for ${r.result} has fewer than two ingredients`);
    for (const id of [...r.ingredients, r.result]) {
      if (!ids.has(id)) errors.push(`Recipe references unknown element: ${id}`);
    }
    if (starters.includes(r.result)) warnings.push(`Recipe produces starter element ${r.result}`);
  }

  const engine = new RecipeEngine(recipes);
  for (const c of engine.conflicts) errors.push(`Conflicting recipe ${c.key}: ${c.results.join(' vs ')}`);
  for (const d of engine.duplicates) errors.push(`Duplicate recipe: ${d}`);

  const depth = computeReachability(starters, recipes);
  const unreachable = elements.filter((e) => !depth.has(e.id)).map((e) => e.id);
  for (const u of unreachable) errors.push(`Unreachable element: ${u}`);

  return { ok: errors.length === 0, errors, warnings, depth, unreachable };
}
