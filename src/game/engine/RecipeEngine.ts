import type { RecipeDef } from '../data/types';

/** Order-independent key: ingredient IDs sorted and joined. Works for any arity. */
export function recipeKey(ingredients: readonly string[]): string {
  return [...ingredients].sort().join('+');
}

export interface RecipeConflict {
  key: string;
  results: string[];
}

/**
 * Hash-based recipe lookup. Recipes are handcrafted; unknown combinations
 * simply return null.
 */
export class RecipeEngine {
  private readonly byKey = new Map<string, string>();
  private readonly byResult = new Map<string, RecipeDef[]>();
  private readonly byIngredient = new Map<string, RecipeDef[]>();
  readonly conflicts: RecipeConflict[] = [];
  readonly duplicates: string[] = [];

  constructor(private readonly recipes: readonly RecipeDef[]) {
    for (const r of recipes) {
      const key = recipeKey(r.ingredients);
      const existing = this.byKey.get(key);
      if (existing !== undefined) {
        if (existing !== r.result) this.conflicts.push({ key, results: [existing, r.result] });
        else this.duplicates.push(key);
        continue; // first definition wins; validator reports the problem
      }
      this.byKey.set(key, r.result);
      push(this.byResult, r.result, r);
      for (const ing of new Set(r.ingredients)) push(this.byIngredient, ing, r);
    }
  }

  /** Returns the result ID, or null when the combination is unknown. */
  combine(...ingredients: string[]): string | null {
    if (ingredients.length < 2) return null;
    return this.byKey.get(recipeKey(ingredients)) ?? null;
  }

  recipesFor(resultId: string): readonly RecipeDef[] {
    return this.byResult.get(resultId) ?? [];
  }

  recipesUsing(ingredientId: string): readonly RecipeDef[] {
    return this.byIngredient.get(ingredientId) ?? [];
  }

  all(): readonly RecipeDef[] {
    return this.recipes;
  }

  get size(): number {
    return this.byKey.size;
  }
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}
