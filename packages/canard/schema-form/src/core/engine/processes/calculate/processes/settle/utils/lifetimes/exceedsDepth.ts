import type { State } from '../../../../structures/state/types/state';
import { closesFields } from '../../../../structures/state/utils/readings/closesFields';
import { readWhole } from '../../../../structures/state/utils/readings/readWhole';
import { isOpaqueObject } from '../../../../structures/state/utils/values/isOpaqueObject';
import { RECURSION_DEPTH_LIMIT } from '../../constants/structureLimit';

/**
 * Tell whether a field lies deeper than its declaration may reach. The fields below a value read whole, such as a null,
 * show for one step when the field with that value appears, and leave with the next one. They count from that field on: a
 * form that loads opens again as well, and a recursion that finds no end in that step still stops.
 * @param state - The mounted state.
 * @param id - A live field or virtual group past the limit in a recursion (`standsInRecursion`).
 */
export function exceedsDepth(state: State, id: number): boolean {
  let up = state.parent[id];
  while (
    up >= 0 &&
    (state.depth[up] > RECURSION_DEPTH_LIMIT || !isReadWhole(state, up))
  )
    up = state.parent[up];
  return up < 0 || state.depth[id] - state.depth[up] > RECURSION_DEPTH_LIMIT;
}

/** Tell whether a field reads its source whole, or may once the step has given it what was written to its address. */
function isReadWhole(state: State, id: number): boolean {
  if (closesFields(state, id)) return true;
  const written = state.work.parkedValues.get(state.slot[id])?.value;
  return (
    written === null ||
    isOpaqueObject(written) ||
    readWhole(state, id, written) !== undefined
  );
}
