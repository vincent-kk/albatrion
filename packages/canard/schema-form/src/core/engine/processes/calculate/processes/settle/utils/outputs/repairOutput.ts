import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type {
  FormerOutput,
  TwinColumn,
} from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { OUTPUT_COLUMNS } from '../../constants/outputColumns';
import { needsFullBuild } from './repairOutput/needsFullBuild';
import { patchTwin } from './repairOutput/patchTwin';

/**
 * Bring a container's twin to the output of the current state (`buildOutput`), the one way to make it. Only the places of
 * the children that changed are patched, each with the value a full build places there (`placeChild`). A twin that is null,
 * or that `needsFullBuild` rejects, is built again in full. A container that is not live, or whose output is no array or
 * plain object the engine makes from children (a value read whole, nothing at all), keeps none.
 * @param state - The state; reads the container's columns and its children's outputs in the same column. Sets the twin of the
 *   container, which it may edit in place, lists it in `repairedTwins` and, through `buildOutput`, refreshes the cached
 *   undeclared keys.
 * @param id - A container occurrence (object or array).
 * @param children - The occurrences whose places may have changed since the twin was current, or the container itself where
 *   its own shape may have; null builds the twin in full.
 * @param column - Which twin: the commit repairs `twin`, a wave `solvedTwin`.
 * @param former - Gains what each patched place held.
 * @returns Whether a patch changed a place, or undefined for a twin made anew, which the caller compares itself.
 */
export function repairOutput(
  state: State,
  id: number,
  children: Iterable<number> | null,
  column: TwinColumn,
  former?: FormerOutput,
): boolean | undefined {
  const twins = state[column];
  const twin = twins[id];
  state.repairedTwins[column].add(id);
  if (
    twin !== null &&
    children !== null &&
    state.live[id] &&
    !needsFullBuild(state, id, twin, children)
  )
    return patchTwin(state, twin, children, column, former);
  const output = state.live[id]
    ? buildOutput(state, id, true, state[OUTPUT_COLUMNS[column]])
    : undefined;
  const isList = state.kind[id] === ARRAY;
  if (isList && isArray(output)) twins[id] = output;
  else twins[id] = !isList && isPlainObject(output) ? output : null;
  return undefined;
}
