import type { State } from '../../../../structures/state/types/state';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { buildDiagnosticContainer } from './buildDiagnosticContainer';
import { copyTwin } from './copyTwin';
import { refreshTwin } from './refreshTwin';

/**
 * Rebuild the output of every listed container, deepest first (MODEL 123: `out(p)` is the one definition of a
 * container's output; the kept object stands only when it equals `out(p)`), and append each container whose output
 * object differs from its published one to `notify`. A container that keeps a twin brings it to `out(p)` from the kids
 * that changed (`refreshTwin`) and publishes a copy of it; any other is built with `buildOutput`. A produced container
 * whose output equals its published one keeps the published object.
 * @param state - The mounted state at commit. Drains `buckets` (filled by `listRebuilds`), emptying each bucket and each
 * drained container's `childOccurrences`; reads `live`, `published` and the produced marks; sets `solved` and `twin` of each live
 * listed container.
 * @param notify - The occurrences to publish; this function appends to it.
 */
export function rebuildOutputs(state: State, notify: number[]) {
  const buckets = state.buckets;
  for (let index = buckets.length - 1; index >= 0; index--) {
    const bucket = buckets[index];
    if (bucket === undefined) continue;
    for (let bucketIndex = 0; bucketIndex < bucket.length; bucketIndex++) {
      const id = bucket[bucketIndex];
      if (state.live[id] && state.diagnostic && state.graph.hasRecursiveLayout) {
        state.solved[id] = buildDiagnosticContainer(state, id);
      } else if (state.live[id]) {
        const twin = refreshTwin(state, id, state.childOccurrences[id]);
        if (typeof twin === 'boolean') {
          if (twin) state.solved[id] = copyTwin(state.twin[id]!);
        } else {
          const out = twin ?? buildOutput(state, id);
          if (!isSameOutput(state.solved[id], out)) state.solved[id] = twin === null ? out : copyTwin(twin);
        }
        if (
          state.template[id].produced[state.local[id]] &&
          state.solved[id] !== state.published[id] &&
          isSameOutput(state.published[id], state.solved[id])
        )
          state.solved[id] = state.published[id];
      }
      if (state.published[id] !== state.solved[id]) notify.push(id);
      state.childOccurrences[id].length = 0;
    }
    bucket.length = 0;
  }
}
