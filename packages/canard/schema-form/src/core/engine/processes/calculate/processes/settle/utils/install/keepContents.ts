import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { matchesContainerKind } from '../../../../structures/state/utils/readings/matchesContainerKind';
import { clearContents } from './clearContents';
import { divideWholeRecord } from './divideWholeRecord';

/**
 * Let a container that shows again go on with what lies below it. What lies below stays at its addresses while the
 * address shows another type or nothing, so a container whose source is of another kind, or a list that has none, first
 * ends it. Where a rule cut the container in this wave, that waits for the end of the step (`settleCuts`), because a field that appears
 * takes what it kept. Below an object without a source something is left only if a rule cleared it in this wave, and a field that
 * appears still takes that.
 * @param state - The state; journals the change.
 * @param id - An object or an array that keeps its source.
 */
export function keepContents(state: State, id: number): void {
  const source = state.stored[state.slot[id]];
  if (matchesContainerKind(state.kind[id], source))
    divideWholeRecord(state, id);
  else if (
    (source !== undefined || state.kind[id] === ARRAY) &&
    !state.work.cutContainers.holds(state, id)
  )
    clearContents(state, id);
}
