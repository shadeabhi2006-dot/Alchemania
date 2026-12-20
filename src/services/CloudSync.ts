import type { CloudSyncProvider, SaveData } from './PersistenceService';

/**
 * Placeholder for future Firebase Firestore cloud saves.
 *
 * To enable later:
 *   1. `npm install firebase`
 *   2. Implement pull/push with Firestore, e.g. a document at
 *      `saves/{uid}` holding the SaveData object:
 *        const ref = doc(db, 'saves', uid);
 *        pull: (await getDoc(ref)).data() ?? null
 *        push: await setDoc(ref, data)
 *   3. Pass an instance to `new PersistenceService(localRepo, provider)`.
 *
 * The crafting engine and UI need no changes: PersistenceService already
 * reconciles local and remote saves by `savedAt`.
 */
export class FirestoreSyncProvider implements CloudSyncProvider {
  readonly kind = 'firestore';
  async pull(): Promise<SaveData | null> {
    throw new Error('Cloud sync is not configured in this build.');
  }
  async push(_data: SaveData): Promise<void> {
    throw new Error('Cloud sync is not configured in this build.');
  }
}
