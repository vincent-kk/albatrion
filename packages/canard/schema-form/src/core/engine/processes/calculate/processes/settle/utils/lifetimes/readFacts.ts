import type { EngineState } from '../../../../structures/state/types/engineState';
import type { FieldFacts } from '../../../../structures/graph/types/compiledGraph';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read the compiled facts of a field occurrence through its template: an item instance's id lies beyond the compiled
 * fields, so its facts are those of its local occurrence in the template it instantiates.
 * @param engineState - The engine state; reads the compiled facts.
 * @param state - The core state.
 * @param id - A field occurrence.
 * @returns The field's facts; an item field's `segments` are relative to its item's root.
 */
export function readFacts(engineState: EngineState, state: State, id: number): FieldFacts {
  return engineState.compiled.facts.get(state.template[id])![state.local[id]];
}
