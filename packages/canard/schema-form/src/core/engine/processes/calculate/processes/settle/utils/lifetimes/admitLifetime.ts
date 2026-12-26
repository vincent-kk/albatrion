import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { toOccurrenceRef } from './toOccurrenceRef';

/**
 * Begin the lifetime of a live field occurrence (the contract's `OccurrenceRef`: never reused): a field of the form's
 * own graph uses its occurrence id on first admission. Subsequent admissions and item fields use fresh refs.
 * @param engineState - The engine state; records the ref both ways and advances `nextRef` for an item field.
 * @param state - The core state.
 * @param id - A live field occurrence holding no admitted lifetime.
 * @returns The new ref.
 */
export function admitLifetime(engineState: EngineState, state: State, id: number): number {
  const ref = toOccurrenceRef(state.template[id] === state.graph && engineState.refOf[id] === undefined ? id : engineState.nextRef++);
  engineState.refOf[id] = ref;
  engineState.refGen[id] = state.gen[id];
  engineState.idOf.set(ref, id);
  return ref;
}
