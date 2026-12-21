import type { DiscoveryState } from '../game/engine/DiscoveryEngine';
import type { AchievementState, HintState, Stats } from '../game/engine/ProgressionEngine';
import type { WorkspaceState } from '../game/engine/WorkspaceModel';
import { sanitizeSettings, type Settings } from '../game/settings';

export const SAVE_VERSION = 1;

/** Everything the game persists. One document per save slot. */
export interface SaveData {
  version: number;
  savedAt: number;
  discovery: DiscoveryState;
  workspace: WorkspaceState;
  settings: Settings;
  achievements: AchievementState[];
  stats: Stats;
  hint: HintState | null;
}

/** A local store for save data. The crafting engine never sees which one is used. */
export interface SaveRepository {
  readonly kind: string;
  load(): Promise<SaveData | null>;
  save(data: SaveData): Promise<void>;
  clear(): Promise<void>;
}

/**
 * Optional remote sync, e.g. Firebase Firestore. Not used in the first
 * release: implement this interface and pass it to PersistenceService to add
 * cloud saves without touching the engine. See src/services/CloudSync.ts.
 */
export interface CloudSyncProvider {
  readonly kind: string;
  pull(): Promise<SaveData | null>;
  push(data: SaveData): Promise<void>;
}

const DB_NAME = 'alchemania';
const STORE = 'saves';
const SLOT = 'slot-1';

export class IndexedDBRepository implements SaveRepository {
  readonly kind = 'indexeddb';
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  private db(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const req = this.factory.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error('IndexedDB open blocked'));
      });
      this.dbPromise.catch(() => (this.dbPromise = null));
    }
    return this.dbPromise;
  }

  private async tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.db();
    return new Promise<T>((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(req.result);
      t.onerror = () => reject(t.error ?? req.error);
      t.onabort = () => reject(t.error ?? new Error('Transaction aborted'));
    });
  }

  async load(): Promise<SaveData | null> {
    return migrate(await this.tx('readonly', (s) => s.get(SLOT)));
  }

  async save(data: SaveData): Promise<void> {
    await this.tx('readwrite', (s) => s.put(data, SLOT));
  }

  async clear(): Promise<void> {
    await this.tx('readwrite', (s) => s.delete(SLOT));
  }
}

/** Fallback when IndexedDB is unavailable (some private browsing modes). */
export class LocalStorageRepository implements SaveRepository {
  readonly kind = 'localstorage';
  private key = `${DB_NAME}:${SLOT}`;
  async load() {
    const raw = localStorage.getItem(this.key);
    return raw ? migrate(JSON.parse(raw)) : null;
  }
  async save(data: SaveData) {
    localStorage.setItem(this.key, JSON.stringify(data));
  }
  async clear() {
    localStorage.removeItem(this.key);
  }
}

export class MemoryRepository implements SaveRepository {
  readonly kind = 'memory';
  data: SaveData | null = null;
  async load() {
    return this.data ? migrate(structuredClone(this.data)) : null;
  }
  async save(data: SaveData) {
    this.data = structuredClone(data);
  }
  async clear() {
    this.data = null;
  }
}

/** Validate and upgrade raw stored data. Returns null if unusable. */
export function migrate(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<SaveData>;
  if (typeof r.version !== 'number' || r.version > SAVE_VERSION) return null;
  if (!r.discovery || !Array.isArray(r.discovery.discovered)) return null;
  return {
    version: SAVE_VERSION,
    savedAt: typeof r.savedAt === 'number' ? r.savedAt : 0,
    discovery: {
      discovered: r.discovery.discovered.filter((x): x is string => typeof x === 'string'),
      history: Array.isArray(r.discovery.history) ? r.discovery.history : [],
    },
    workspace:
      r.workspace && Array.isArray(r.workspace.items)
        ? { items: r.workspace.items, nextUid: Number(r.workspace.nextUid) || 1 }
        : { items: [], nextUid: 1 },
    settings: sanitizeSettings(r.settings),
    achievements: Array.isArray(r.achievements) ? r.achievements : [],
    stats: { combinations: Number(r.stats?.combinations) || 0, failed: Number(r.stats?.failed) || 0 },
    hint: r.hint && typeof r.hint.targetId === 'string' ? r.hint : null,
  };
}

/** Pick the best local repository available in this browser. */
export async function createDefaultRepository(): Promise<SaveRepository> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const repo = new IndexedDBRepository();
      await repo.load();
      return repo;
    } catch {
      /* fall through */
    }
  }
  try {
    localStorage.setItem('alchemania:probe', '1');
    localStorage.removeItem('alchemania:probe');
    return new LocalStorageRepository();
  } catch {
    return new MemoryRepository();
  }
}

/**
 * Debounced saving on top of a repository, with an optional cloud provider.
 * Saves happen locally first; cloud sync failures never block play.
 */
export class PersistenceService {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pending: (() => SaveData) | null = null;
  lastError: unknown = null;

  constructor(
    private readonly repo: SaveRepository,
    private readonly cloud: CloudSyncProvider | null = null,
    private readonly delayMs = 400,
  ) {}

  get kind() {
    return this.repo.kind;
  }

  async load(): Promise<SaveData | null> {
    const local = await this.repo.load();
    if (!this.cloud) return local;
    try {
      const remote = migrate(await this.cloud.pull());
      if (remote && (!local || remote.savedAt > local.savedAt)) return remote;
    } catch (e) {
      this.lastError = e;
    }
    return local;
  }

  schedule(build: () => SaveData): void {
    this.pending = build;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.delayMs);
  }

  async flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const build = this.pending;
    this.pending = null;
    if (!build) return;
    const data = build();
    try {
      await this.repo.save(data);
      this.lastError = null;
    } catch (e) {
      this.lastError = e;
    }
    if (this.cloud) this.cloud.push(data).catch((e) => (this.lastError = e));
  }

  async clear(): Promise<void> {
    this.pending = null;
    if (this.timer) clearTimeout(this.timer);
    await this.repo.clear();
  }
}
