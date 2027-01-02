import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * The containers whose output may have changed, by containment depth, each with the occurrences it has to be repaired for
 * (`repairOutput`): the children whose places may have changed, and the container itself where its own shape may have.
 */
export type DirtyOutputs = readonly (
  | ReadonlyMap<number, readonly number[]>
  | undefined
)[];

/**
 * Collect every container around occurrences that changed, and those among them that are containers. The way up from an
 * occurrence ends at the first container that is listed already, once that one knows the child it was reached through, so
 * the work follows the changed places and the paths above them.
 * @param state - The state; reads the kind, the parent and the depth of each occurrence.
 * @param changed - The occurrences, each once.
 * @returns The containers in the order they were first reached at each depth, each with the occurrences that led there.
 */
export function collectDirty(
  state: State,
  changed: Iterable<number>,
): DirtyOutputs {
  const levels: Map<number, number[]>[] = [];
  for (const id of changed) {
    let child = id;
    let at =
      state.kind[id] === OBJECT || state.kind[id] === ARRAY
        ? id
        : state.parent[id];
    while (at >= 0) {
      const level = (levels[state.depth[at]] ??= new Map<number, number[]>());
      const children = level.get(at);
      if (children !== undefined) {
        children.push(child);
        break;
      }
      level.set(at, [child]);
      child = at;
      at = state.parent[at];
    }
  }
  return levels;
}
