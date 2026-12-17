import type { State } from '../../../../structures/state/types/state';

/**
 * Tell whether a default filled an address in the current operation (MODEL 245): the field's default opportunity and
 * its slot's source were both taken in this operation.
 * @param state - The core state after the operation.
 * @param id - A field occurrence.
 */
export function isDefaultFill(state: State, id: number): boolean {
  return state.markedAt[id] === state.operation && state.sourceAt[state.slot[id]] === state.operation;
}
