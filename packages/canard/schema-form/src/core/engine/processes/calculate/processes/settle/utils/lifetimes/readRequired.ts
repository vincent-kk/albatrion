import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read required from the parent binding of an expanded property root (MODEL 114).
 * @param engineState - The engine's field facts.
 * @param state - The currently bound occurrence tree.
 * @param id - The field being published.
 * @param fallback - The field's own compiled required mark.
 * @returns The binding's required mark.
 */
export function readRequired(engineState: EngineState, state: State, id: number, fallback: boolean): boolean {
  if (!state.graph.hasRecursiveLayout || state.local[id] !== 0) return fallback;
  const parent = state.parent[id];
  if (state.kind[parent] !== OBJECT) return fallback;
  const owner = state.template[parent];
  const name = state.template[id].key[0];
  const local = owner.childByKey[state.local[parent]]?.get(name)?.[0];
  return local === undefined ? fallback : engineState.compiled.facts.get(owner)![local].isRequired;
}
