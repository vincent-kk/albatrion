import type { State } from '../../../../../structures/state/types/state';

/**
 * Take the first layout off the snapshot, which shows what was published last again.
 * @param state - The state after the first step of an input; empties `coveredEntries`.
 */
export function restoreSnapshot(state: State): void {
  const { snapshot, work } = state;
  for (const [id, { isLive, solved, ownRow, source }] of work.coveredEntries) {
    snapshot.live[id] = isLive;
    snapshot.solved[id] = solved;
    snapshot.ownRows[id] = ownRow;
    snapshot.stored[id] = source;
  }
  work.coveredEntries.clear();
}
