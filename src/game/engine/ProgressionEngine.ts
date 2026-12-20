import type { Category, ElementDef } from '../data/types';
import { CATEGORIES } from '../data/types';
import type { RecipeEngine } from './RecipeEngine';
import { computeReachability } from './validateContent';

export interface Stats {
  combinations: number;
  failed: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  /** Returns progress in [0, target]. */
  progress: (ctx: ProgressContext) => number;
  target: number;
}

export interface AchievementState {
  id: string;
  unlockedAt: number;
}

export interface ProgressContext {
  discovered: ReadonlySet<string>;
  stats: Stats;
}

export interface CategoryProgress {
  category: Category;
  label: string;
  found: number;
  total: number;
}

export interface Hint {
  /** The recipe this hint points toward (result kept private from the UI). */
  targetId: string;
  /** Category of the hidden result, safe to reveal. */
  category: Category;
  /** Revealed ingredients so far (1 or 2). */
  ingredients: string[];
  level: 1 | 2;
}

export interface HintState {
  targetId: string;
  level: 1 | 2;
}

/** Progress, achievements and hints. Hints only ever point at real recipes. */
export class ProgressionEngine {
  readonly achievements: AchievementDef[];
  private readonly depth: Map<string, number>;

  constructor(private readonly elements: readonly ElementDef[], private readonly recipes: RecipeEngine) {
    const starters = elements.filter((e) => e.starter).map((e) => e.id);
    this.depth = computeReachability(starters, recipes.all());
    this.achievements = buildAchievements(elements);
  }

  categoryProgress(discovered: ReadonlySet<string>): CategoryProgress[] {
    return CATEGORIES.map((c) => {
      const all = this.elements.filter((e) => e.category === c.id);
      return { category: c.id, label: c.label, total: all.length, found: all.filter((e) => discovered.has(e.id)).length };
    });
  }

  /** Achievements newly satisfied by the context and not yet unlocked. */
  evaluate(ctx: ProgressContext, unlocked: ReadonlySet<string>): AchievementDef[] {
    return this.achievements.filter((a) => !unlocked.has(a.id) && a.progress(ctx) >= a.target);
  }

  /** Undiscovered elements that can be crafted right now, shallowest first. */
  craftableNow(discovered: ReadonlySet<string>): { result: string; ingredients: string[] }[] {
    const seen = new Set<string>();
    const out: { result: string; ingredients: string[] }[] = [];
    for (const r of this.recipes.all()) {
      if (discovered.has(r.result) || seen.has(r.result)) continue;
      if (!r.ingredients.every((i) => discovered.has(i))) continue;
      seen.add(r.result);
      out.push({ result: r.result, ingredients: r.ingredients });
    }
    return out.sort((a, b) => (this.depth.get(a.result) ?? 99) - (this.depth.get(b.result) ?? 99));
  }

  /**
   * Advance a hint: keep the current target while it is still undiscovered
   * (revealing a second ingredient), otherwise choose a new target.
   */
  nextHint(discovered: ReadonlySet<string>, current: HintState | null): HintState | null {
    if (current && !discovered.has(current.targetId)) {
      const recipe = this.usableRecipe(current.targetId, discovered);
      if (recipe) return { targetId: current.targetId, level: 2 };
    }
    const options = this.craftableNow(discovered);
    if (options.length === 0) return null;
    // Pick among the shallowest few so hints feel varied but approachable.
    const pool = options.slice(0, Math.min(3, options.length));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { targetId: pick.result, level: 1 };
  }

  describeHint(state: HintState | null, discovered: ReadonlySet<string>): Hint | null {
    if (!state || discovered.has(state.targetId)) return null;
    const recipe = this.usableRecipe(state.targetId, discovered);
    const target = this.elements.find((e) => e.id === state.targetId);
    if (!recipe || !target) return null;
    return {
      targetId: state.targetId,
      category: target.category,
      ingredients: state.level === 1 ? [recipe[0]] : [...recipe],
      level: state.level,
    };
  }

  private usableRecipe(result: string, discovered: ReadonlySet<string>): string[] | null {
    const r = this.recipes.recipesFor(result).find((x) => x.ingredients.every((i) => discovered.has(i)));
    return r ? r.ingredients : null;
  }
}

function buildAchievements(elements: readonly ElementDef[]): AchievementDef[] {
  const count = (pred: (e: ElementDef) => boolean) => (ctx: ProgressContext) =>
    elements.filter((e) => pred(e) && ctx.discovered.has(e.id)).length;
  const total = (pred: (e: ElementDef) => boolean) => elements.filter(pred).length;
  const all = () => true;
  const nonStarter = (e: ElementDef) => !e.starter;
  const isEntity = (e: ElementDef) => e.category === 'entities';
  const byAlign = (a: string) => (e: ElementDef) => e.alignment === a;
  const byCat = (c: Category) => (e: ElementDef) => e.category === c;

  const list: AchievementDef[] = [
    { id: 'first-spark', name: 'First Spark', description: 'Make your first discovery.', progress: count(nonStarter), target: 1 },
    { id: 'apprentice', name: 'Apprentice', description: 'Discover 10 entries.', progress: count(all), target: 10 },
    { id: 'initiate', name: 'Initiate of the Craft', description: 'Discover 25 entries.', progress: count(all), target: 25 },
    { id: 'adept', name: 'Adept', description: 'Discover 50 entries.', progress: count(all), target: 50 },
    { id: 'magus', name: 'Magus', description: 'Discover 75 entries.', progress: count(all), target: 75 },
    { id: 'first-summon', name: 'Through the Veil', description: 'Summon your first entity.', progress: count(isEntity), target: 1 },
    { id: 'light-bearer', name: 'Light Bearer', description: 'Summon every benevolent entity.', progress: count(byAlign('benevolent')), target: total(byAlign('benevolent')) },
    { id: 'balance-keeper', name: 'Keeper of Balance', description: 'Summon every neutral entity.', progress: count(byAlign('neutral')), target: total(byAlign('neutral')) },
    { id: 'pact-of-shadows', name: 'Pact of Shadows', description: 'Summon every malevolent entity.', progress: count(byAlign('malevolent')), target: total(byAlign('malevolent')) },
    { id: 'naturalist', name: 'Hedge Witch', description: 'Discover all of Nature.', progress: count(byCat('nature')), target: total(byCat('nature')) },
    { id: 'stargazer', name: 'Stargazer', description: 'Discover every Celestial entry.', progress: count(byCat('celestial')), target: total(byCat('celestial')) },
    { id: 'arcanist', name: 'Arcanist', description: 'Master every Arcane entry.', progress: count(byCat('arcane')), target: total(byCat('arcane')) },
    { id: 'artificer', name: 'Artificer', description: 'Forge every Artifact.', progress: count(byCat('artifacts')), target: total(byCat('artifacts')) },
    { id: 'witness', name: 'Witness of the Uncanny', description: 'Witness every Supernatural phenomenon.', progress: count(byCat('phenomena')), target: total(byCat('phenomena')) },
    { id: 'tireless', name: 'Tireless Experimenter', description: 'Attempt 100 combinations.', progress: (c) => c.stats.combinations + c.stats.failed, target: 100 },
    { id: 'veil-walker', name: 'Veil Walker', description: 'Complete the grimoire: all 100 entries.', progress: count(all), target: elements.length },
  ];
  return list;
}
