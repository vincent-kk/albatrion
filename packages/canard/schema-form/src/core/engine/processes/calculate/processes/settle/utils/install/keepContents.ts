import type { State } from '../../../../structures/state/types/state';
import { matchesContainerKind } from '../../../../structures/state/utils/readings/matchesContainerKind';
import { clearContents } from './clearContents';
import { divideWholeRecord } from './divideWholeRecord';

/**
 * Let a container that shows again go on with what lies below it. What lies below stays at its addresses while the
 * address shows another type or nothing, so a container whose source is of another kind, or that has none, first ends it.
 * @param state - The state; journals the change.
 * @param id - An object or an array that keeps its source.
 */
export function keepContents(state: State, id: number): void {
  if (matchesContainerKind(state.kind[id], state.stored[state.slot[id]]))
    divideWholeRecord(state, id);
  else clearContents(state, id);
}
