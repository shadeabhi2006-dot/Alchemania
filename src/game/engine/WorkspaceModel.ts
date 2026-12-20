export interface WorkspaceItem {
  uid: number;
  elementId: string;
  x: number;
  y: number;
}

export interface WorkspaceState {
  items: WorkspaceItem[];
  nextUid: number;
}

export type UndoEntry =
  | { type: 'combine'; removed: WorkspaceItem[]; added: WorkspaceItem }
  | { type: 'clear'; removed: WorkspaceItem[] };

const MAX_UNDO = 50;
export const MAX_WORKSPACE_ITEMS = 120;

/** The canonical list of elements on the crafting canvas. Phaser renders from it. */
export class WorkspaceModel {
  private items = new Map<number, WorkspaceItem>();
  private nextUid = 1;
  private undoStack: UndoEntry[] = [];

  load(state: WorkspaceState | undefined): void {
    this.items.clear();
    this.undoStack = [];
    this.nextUid = 1;
    if (!state) return;
    for (const it of state.items) {
      if (!Number.isFinite(it.x) || !Number.isFinite(it.y)) continue;
      this.items.set(it.uid, { ...it });
      this.nextUid = Math.max(this.nextUid, it.uid + 1);
    }
    this.nextUid = Math.max(this.nextUid, state.nextUid);
  }

  serialize(): WorkspaceState {
    return { items: this.list().map((i) => ({ ...i })), nextUid: this.nextUid };
  }

  list(): WorkspaceItem[] {
    return [...this.items.values()];
  }

  get(uid: number): WorkspaceItem | undefined {
    return this.items.get(uid);
  }

  get size(): number {
    return this.items.size;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  add(elementId: string, x: number, y: number): WorkspaceItem {
    const item = { uid: this.nextUid++, elementId, x, y };
    this.items.set(item.uid, item);
    if (this.items.size > MAX_WORKSPACE_ITEMS) {
      // Keep the canvas manageable: drop the oldest item.
      const oldest = this.items.keys().next().value as number;
      if (oldest !== item.uid) this.items.delete(oldest);
    }
    return item;
  }

  move(uid: number, x: number, y: number): void {
    const it = this.items.get(uid);
    if (it) {
      it.x = x;
      it.y = y;
    }
  }

  remove(uid: number): WorkspaceItem | undefined {
    const it = this.items.get(uid);
    this.items.delete(uid);
    return it;
  }

  /** Replace two items with a result, recording an undo entry. */
  combine(a: WorkspaceItem, b: WorkspaceItem, resultId: string): WorkspaceItem {
    this.items.delete(a.uid);
    this.items.delete(b.uid);
    const added = this.add(resultId, (a.x + b.x) / 2, (a.y + b.y) / 2);
    this.pushUndo({ type: 'combine', removed: [{ ...a }, { ...b }], added: { ...added } });
    return added;
  }

  clear(): void {
    if (this.items.size === 0) return;
    this.pushUndo({ type: 'clear', removed: this.list().map((i) => ({ ...i })) });
    this.items.clear();
  }

  /** Revert the last combination or clear. Returns the reverted entry. */
  undo(): UndoEntry | null {
    const entry = this.undoStack.pop();
    if (!entry) return null;
    if (entry.type === 'combine') this.items.delete(entry.added.uid);
    for (const it of entry.removed) this.items.set(it.uid, { ...it });
    return entry;
  }

  private pushUndo(entry: UndoEntry) {
    this.undoStack.push(entry);
    if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
  }
}
