import type { ShownEnd } from '../../../../structures/state/types/injectionState';
import type { State } from '../../../../structures/state/types/state';
import { readEndBefore } from './readEndBefore';

/**
 * Read where a list ended that no handler has looked at in this input. The commit alone edits its own copy, so the copy
 * still holds what the list showed before the input.
 * @param state - The state before the commit.
 * @param id - A list that left its empty end out before the input.
 * @returns The end, which is also what the handlers saw last.
 */
export function readShownEnd(state: State, id: number): ShownEnd {
  const former = { twin: state.twin[id], places: undefined, end: undefined };
  const before = readEndBefore(state, id, former);
  return { before, last: before };
}
