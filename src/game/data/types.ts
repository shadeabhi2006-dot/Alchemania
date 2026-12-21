export type Category =
  | 'primal'
  | 'nature'
  | 'materials'
  | 'celestial'
  | 'arcane'
  | 'entities'
  | 'artifacts'
  | 'phenomena';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type Alignment = 'benevolent' | 'malevolent' | 'neutral';

export interface ElementDef {
  id: string;
  name: string;
  category: Category;
  rarity: Rarity;
  description: string;
  starter?: boolean;
  /** Entities only. */
  alignment?: Alignment;
  /** Entities only: longer lore shown on summoning. */
  lore?: string;
}

export interface RecipeDef {
  /** Two ingredient IDs initially; the engine accepts any count. */
  ingredients: string[];
  result: string;
}

export const CATEGORIES: { id: Category; label: string; expected: number }[] = [
  { id: 'primal', label: 'Primal', expected: 8 },
  { id: 'nature', label: 'Nature', expected: 14 },
  { id: 'materials', label: 'Materials', expected: 12 },
  { id: 'celestial', label: 'Celestial', expected: 10 },
  { id: 'arcane', label: 'Arcane', expected: 14 },
  { id: 'entities', label: 'Entities', expected: 20 },
  { id: 'artifacts', label: 'Artifacts', expected: 12 },
  { id: 'phenomena', label: 'Phenomena', expected: 10 },
];

export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const ALIGNMENTS: { id: Alignment; label: string }[] = [
  { id: 'benevolent', label: 'Benevolent' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'malevolent', label: 'Malevolent' },
];
