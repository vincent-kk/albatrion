import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * List every container whose output the commit rebuilds:
 * a changed container and each ancestor of a changed occurrence, once per operation, by containment depth.
 * Each listed container also gains the occurrences through which the walk reached it (`childOccurrences`): a changed
 * container itself, a changed occurrence under its parent, and each container the walk leaves under its parent, every
 * (container, child) pair once per commit, also when the container is already listed.
 * @param state - The mounted state at commit. Reads `changed` (each occurrence once), `kind`, `parent` and `depth`;
 * stamps `builtAt` with the current operation, appends
 * each listed container to `buckets[depth]` and each child to its container's `childOccurrences` list (emptied by
 * `rebuildOutputs`).
 */
export function listRebuilds(state: State) {
  const { changed, operation, buckets, childOccurrences } = state;
  for (let index = 0; index < changed.length; index++) {
    let child = changed[index];
    let up =
      state.kind[child] === OBJECT || state.kind[child] === ARRAY
        ? child
        : state.parent[child];
    while (up >= 0) {
      const children = (childOccurrences[up] ??= []);
      const isListed = state.builtAt[up] === operation;
      // Before the child: an input that is undone empties the lists of the stamped containers.
      state.builtAt[up] = operation;
      children.push(child);
      if (isListed) break;
      (buckets[state.depth[up]] ??= []).push(up);
      child = up;
      up = state.parent[up];
    }
  }
}
