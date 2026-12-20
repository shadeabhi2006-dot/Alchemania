export interface DiscoveryRecord {
  id: string;
  /** Epoch milliseconds. */
  at: number;
  /** Ingredients that produced it (absent for starters). */
  ingredients?: string[];
}

export interface DiscoveryState {
  discovered: string[];
  history: DiscoveryRecord[];
}

/**
 * Tracks which elements the player has found. Each element is recorded
 * exactly once, so a first-discovery notification can never repeat.
 */
export class DiscoveryEngine {
  private readonly set = new Set<string>();
  private order: string[] = [];
  private history: DiscoveryRecord[] = [];

  constructor(private readonly validIds: ReadonlySet<string>, private readonly starters: readonly string[]) {
    this.reset();
  }

  reset(): void {
    this.set.clear();
    this.order = [];
    this.history = [];
    for (const id of this.starters) this.record(id, undefined, 0);
  }

  load(state: DiscoveryState): void {
    this.reset();
    const at = new Map(state.history.map((h) => [h.id, h]));
    for (const id of state.discovered) {
      if (!this.validIds.has(id) || this.set.has(id)) continue; // drop unknown/duplicate ids from old saves
      const h = at.get(id);
      this.record(id, h?.ingredients, h?.at ?? 0);
    }
  }

  /** Returns true only the first time an element is discovered. */
  discover(id: string, ingredients?: string[], now = Date.now()): boolean {
    if (!this.validIds.has(id)) throw new Error(`Cannot discover unknown element ${id}`);
    if (this.set.has(id)) return false;
    this.record(id, ingredients, now);
    return true;
  }

  has(id: string): boolean {
    return this.set.has(id);
  }

  get count(): number {
    return this.set.size;
  }

  ids(): readonly string[] {
    return this.order;
  }

  getHistory(): readonly DiscoveryRecord[] {
    return this.history;
  }

  /** Most recent non-starter discoveries, newest first. */
  recent(limit: number): string[] {
    const out: string[] = [];
    for (let i = this.history.length - 1; i >= 0 && out.length < limit; i--) {
      if (this.history[i].ingredients) out.push(this.history[i].id);
    }
    return out;
  }

  serialize(): DiscoveryState {
    return { discovered: [...this.order], history: this.history.map((h) => ({ ...h })) };
  }

  private record(id: string, ingredients: string[] | undefined, at: number) {
    this.set.add(id);
    this.order.push(id);
    this.history.push(ingredients ? { id, at, ingredients: [...ingredients] } : { id, at });
  }
}
