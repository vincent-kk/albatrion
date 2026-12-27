import type { State } from '../../../../../structures/state/types/state';
import { isOutputRead } from '../../../utils/outputs/isOutputRead';

/**
 * Visit changed containers from the deepest one up, and the kept container around each one whose output changed.
 * @param state - The state; read only.
 * @param containers - The containers to visit.
 * @param publish - Builds the output of one container again and tells whether it changed.
 */
export function drainOutputs(
  state: State,
  containers: Iterable<number>,
  publish: (id: number) => boolean,
): void {
  const levels: Set<number>[] = [];
  const add = (id: number) => (levels[state.depth[id]] ??= new Set()).add(id);
  for (const id of containers) add(id);
  for (let depth = levels.length - 1; depth >= 0; depth--)
    for (const id of levels[depth] ?? []) {
      if (!publish(id)) continue;
      const up = state.parent[id];
      if (
        up >= 0 &&
        state.template[up].produced[state.local[up]] &&
        isOutputRead(state, up)
      )
        add(up);
    }
}
