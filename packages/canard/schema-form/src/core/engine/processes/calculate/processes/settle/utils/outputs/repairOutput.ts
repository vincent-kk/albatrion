import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { FormerOutput } from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { needsFullBuild } from './repairOutput/needsFullBuild';
import { patchTwin } from './repairOutput/patchTwin';

/**
 * Bring a container's twin to the output of the current state (`buildOutput`), the one way to make it. Only the places of
 * the children that changed are patched, each with the value a full build places there (`placeChild`). A twin that is null,
 * or that `needsFullBuild` rejects, is built again in full. A container that is not live, or whose output is no array or
 * plain object the engine makes (null, a stored object read whole, nothing at all), keeps none.
 * @param state - The state; reads the container's columns and its children's solved values. Sets `twin` of the container,
 *   which it may edit in place, notes what it held in `formerOutputs` and, through `buildOutput`, refreshes the cached
 *   undeclared keys.
 * @param id - A container occurrence (object or array).
 * @param children - The occurrences whose places may have changed since the twin was current, or the container itself where
 *   its own shape may have; null builds the twin in full.
 * @returns Whether a patch changed a place, or undefined for a twin made anew, which the caller compares itself.
 */
export function repairOutput(
  state: State,
  id: number,
  children: Iterable<number> | null,
): boolean | undefined {
  const twin = state.twin[id];
  let former: FormerOutput | undefined = state.formerOutputs.get(id);
  if (former === undefined)
    state.formerOutputs.set(
      id,
      (former = { twin, places: undefined, end: undefined }),
    );
  if (
    twin !== null &&
    children !== null &&
    state.live[id] &&
    !needsFullBuild(state, id, twin, children)
  )
    return patchTwin(state, twin, children, former);
  const output = state.live[id]
    ? buildOutput(state, id, undefined, true)
    : undefined;
  state.twin[id] = isArray(output) || isPlainObject(output) ? output : null;
  return undefined;
}
