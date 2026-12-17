import type { State } from '../../../../../structures/state/types/state';

/**
 * Marks for rebuilding the produced containers of the component above a member whose value changed (MODEL 222), up to
 * the first ancestor that is not one of them or is already marked.
 * @param state - The mounted state; read only.
 * @param isBox - The component's produced containers.
 * @param dirty - The containers marked for rebuilding; gains the ancestors found.
 * @param id - The member whose value changed.
 */
export function markBoxesUp(
  state: State,
  isBox: Set<number>,
  dirty: Set<number>,
  id: number,
) {
  for (
    let up = state.parent[id];
    up >= 0 && isBox.has(up) && !dirty.has(up);
    up = state.parent[up]
  )
    dirty.add(up);
}
