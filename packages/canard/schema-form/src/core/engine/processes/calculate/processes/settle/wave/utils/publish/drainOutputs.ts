import type { State } from '../../../../../structures/state/types/state';
import type { WorkList } from '../../../../../structures/state/types/workList';
import { isOutputRead } from '../../../utils/outputs/isOutputRead';

/**
 * Visit changed containers from the deepest one up, and the kept container around each one whose output changed.
 * @param state - The state; read only.
 * @param containers - The containers to visit; empty after the call.
 * @param publish - Builds the output of one container again and tells whether it changed.
 */
export function drainOutputs(
  state: State,
  containers: WorkList,
  publish: (id: number) => boolean,
): void {
  const levels: Set<number>[] = [];
  const read = new Map<number, boolean>();
  containers.takeEach(state, addToLevel, levels);
  for (let depth = levels.length - 1; depth >= 0; depth--)
    for (const id of levels[depth] ?? []) {
      if (!publish(id)) continue;
      const up = state.parent[id];
      if (isOutputRead(state, up, read)) addToLevel(state, up, levels);
    }
  // The climb has visited what the publications listed on their way.
  containers.clear();
}
/** Add a container to those of its depth. */
function addToLevel(state: State, id: number, levels: Set<number>[]): void {
  (levels[state.depth[id]] ??= new Set()).add(id);
}
