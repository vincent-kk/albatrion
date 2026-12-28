import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';

/**
 * Tell from the compiled graph whether a field's subtree, itself included, holds an array field: only then can an
 * operation scoped there begin or end item lifetimes, so only then are the lifetimes below it compared.
 * @param engineState - The engine state; reads the compiled marks.
 * @param state - The core state.
 * @param id - A field occurrence.
 */
export function hasArraysBelow(engineState: EngineState, state: State, id: number): boolean {
  return engineState.compiled.arraysBelow.get(state.contentTemplate[id])![state.contentLocal[id]];
}
