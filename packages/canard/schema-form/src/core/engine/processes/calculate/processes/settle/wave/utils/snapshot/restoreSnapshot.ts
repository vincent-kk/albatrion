import type { State } from '../../../../../structures/state/types/state';

/**
 * Take the first layout off the snapshot, which shows what was published last again.
 * @param state - The state after the first step of an input; empties `coveredEntries`.
 */
export function restoreSnapshot(state: State): void {
  const { snapshot, work } = state;
  for (const [id, { live, solved, listed }] of work.coveredEntries) {
    snapshot.live[id] = live;
    snapshot.solved[id] = solved;
    if (!listed) continue;
    snapshot.stored[id] = listed.value;
    snapshot.ownRows[id] = true;
  }
  work.coveredEntries.clear();
}
