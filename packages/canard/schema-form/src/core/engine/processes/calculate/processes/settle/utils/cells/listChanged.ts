import type { State } from '../../../../structures/state/types/state';

/**
 * List an occurrence for the commit's rebuild and notification, once per operation.
 * @param state - The state; appends to `changedOccurrences` and stamps `listedAt` with the current operation.
 * @param id - A live occurrence id whose value changed.
 */
export function listChanged(state: State, id: number) {
  if (state.listedAt[id] !== state.operation) state.changedOccurrences.push(id);
  state.listedAt[id] = state.operation;
}
