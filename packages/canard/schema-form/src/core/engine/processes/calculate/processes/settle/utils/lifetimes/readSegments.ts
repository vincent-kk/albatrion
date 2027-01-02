import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { readFacts } from './readFacts';
import { readTypedPath } from '../../../../structures/state/utils/address/readTypedPath';

/**
 * Read a field occurrence's current address, in which an item's last segment is its current position: a field of the
 * form's own graph has its compiled address; an item field is its array's address, its item's position and its address
 * inside the item.
 * @param engineState - The engine state; reads the compiled facts.
 * @param state - The core state.
 * @param id - A field occurrence.
 * @returns The address from the root; the compiled object for a field of the form's own graph, else a new list.
 */
export function readSegments(engineState: EngineState, state: State, id: number): readonly (string | number)[] {
  const own = readFacts(engineState, state, id).segments;
  if (state.template[id] === state.graph) return own;
  const root = state.instanceMap[id][0];
  const position = state.pos[root];
  if (position < 0) return readTypedPath(state, id);
  return [...readSegments(engineState, state, state.parent[root]), position, ...own];
}
