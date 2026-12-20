import elementsJson from './elements.json';
import recipesJson from './recipes.json';
import type { ElementDef, RecipeDef } from './types';

export const ELEMENTS: readonly ElementDef[] = elementsJson.elements as ElementDef[];
export const RECIPES: readonly RecipeDef[] = recipesJson.recipes as RecipeDef[];

export const ELEMENT_BY_ID: ReadonlyMap<string, ElementDef> = new Map(ELEMENTS.map((e) => [e.id, e]));
export const STARTER_IDS: readonly string[] = ELEMENTS.filter((e) => e.starter).map((e) => e.id);
export const TOTAL_ELEMENTS = ELEMENTS.length;

export function getElement(id: string): ElementDef {
  const el = ELEMENT_BY_ID.get(id);
  if (!el) throw new Error(`Unknown element: ${id}`);
  return el;
}
