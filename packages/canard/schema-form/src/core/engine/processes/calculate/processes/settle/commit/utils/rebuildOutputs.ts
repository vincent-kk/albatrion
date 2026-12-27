import type { State } from '../../../../structures/state/types/state';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { trimsOutput } from '../../../../structures/state/utils/readings/trimsOutput';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../utils/journal/journalWrite';
import { copyTwin } from './copyTwin';
import { keepOutput } from './keepOutput';
import { readShownOutput } from './keepOutput/readShownOutput';
import { listTrimmedItems } from './listTrimmedItems';
import { refreshTwin } from './refreshTwin';

/**
 * Rebuild the output of every listed container, deepest first, and append each container whose output
 * object differs from its published one to `notify`. A container that keeps a twin brings it up to date from the kids
 * that changed (`refreshTwin`) and publishes a copy of it; any other is built with `buildOutput`. The value the waves left
 * is not relied on: nothing keeps it up to date once its last reader left (`isOutputRead`). An output that equals the one
 * standing at its place keeps that object (`keepOutput`).
 * @param state - The mounted state at commit. Drains `buckets` (filled by `listRebuilds`), emptying each bucket and each
 * drained container's `childOccurrences`; reads `live` and `published`; sets `solved` and `twin` of each live listed
 * container.
 * @param notify - The occurrences to publish; this function appends to it.
 */
export function rebuildOutputs(state: State, notify: number[]) {
  const buckets = state.buckets;
  for (let index = buckets.length - 1; index >= 0; index--) {
    const bucket = buckets[index];
    if (bucket === undefined) continue;
    for (let bucketIndex = 0; bucketIndex < bucket.length; bucketIndex++) {
      const id = bucket[bucketIndex];
      if (state.live[id]) {
        // Any other value is one the waves made or cleared: it can be out of date, and its objects are not published.
        const isPublished = state.solved[id] === state.published[id];
        journalWrite(state, 'solved', id);
        const twin = refreshTwin(state, id, state.childOccurrences[id]);
        if (typeof twin === 'boolean') {
          if (twin || !isPublished)
            state.solved[id] = copyTwin(state.twin[id]!);
        } else {
          const out = twin ?? buildOutput(state, id);
          if (!isPublished || !isSameOutput(state.solved[id], out))
            state.solved[id] = twin === null ? out : copyTwin(twin);
        }
        if (
          !isPublished ||
          state.published[id] === undefined ||
          trimsOutput(state, id) ||
          readShownOutput(state.published[id]) !== state.published[id]
        )
          keepOutput(
            state,
            id,
            typeof twin === 'boolean' ? state.childOccurrences[id] : null,
          );
      }
      if (state.published[id] !== state.solved[id]) {
        listTrimmedItems(state, id, notify);
        notify.push(id);
      }
      state.childOccurrences[id].length = 0;
    }
    bucket.length = 0;
  }
}
