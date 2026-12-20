import type { Alignment, ElementDef, Rarity } from '../data/types';
import type { RecipeEngine } from './RecipeEngine';

export interface EntityProfile {
  id: string;
  name: string;
  alignment: Alignment;
  rarity: Rarity;
  description: string;
  lore: string;
  /** The canonical discovery recipe (first defined). */
  recipe: string[];
  discovered: boolean;
}

export interface SummoningEvent {
  entity: EntityProfile;
  ingredients: string[];
}

export const ALIGNMENT_THEME: Record<Alignment, { primary: string; secondary: string; glow: string; label: string; omen: string }> = {
  benevolent: { primary: '#f3e3b0', secondary: '#9fd8ff', glow: '#fff4cf', label: 'Benevolent', omen: 'A warm light answers your call.' },
  neutral: { primary: '#a7c4c2', secondary: '#8f86c9', glow: '#c9e6e2', label: 'Neutral', omen: 'Something stirs, undecided, beyond the veil.' },
  malevolent: { primary: '#c2324f', secondary: '#6b2fa0', glow: '#ff4d6d', label: 'Malevolent', omen: 'The candles gutter. Something hungry has heard you.' },
};

/** Knows which elements are entities and builds the data for summoning sequences. */
export class SummoningEngine {
  private readonly entities: Map<string, ElementDef>;

  constructor(elements: readonly ElementDef[], private readonly recipes: RecipeEngine) {
    this.entities = new Map(elements.filter((e) => e.category === 'entities').map((e) => [e.id, e]));
  }

  isEntity(id: string): boolean {
    return this.entities.has(id);
  }

  profile(id: string, discovered: (id: string) => boolean): EntityProfile | null {
    const e = this.entities.get(id);
    if (!e || !e.alignment) return null;
    return {
      id: e.id,
      name: e.name,
      alignment: e.alignment,
      rarity: e.rarity,
      description: e.description,
      lore: e.lore ?? e.description,
      recipe: this.recipes.recipesFor(id)[0]?.ingredients ?? [],
      discovered: discovered(id),
    };
  }

  /** Called on a first discovery; returns a summoning event for entities only. */
  summon(id: string, ingredients: string[]): SummoningEvent | null {
    const entity = this.profile(id, () => true);
    return entity ? { entity, ingredients } : null;
  }

  all(discovered: (id: string) => boolean): EntityProfile[] {
    return [...this.entities.keys()].map((id) => this.profile(id, discovered)!);
  }
}
