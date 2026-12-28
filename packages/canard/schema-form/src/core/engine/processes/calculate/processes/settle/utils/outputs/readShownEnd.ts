import type { State } from '../../../../structures/state/types/state';
import { readEndBefore } from './readEndBefore';

/**
 * Read where a list ended that no handler has looked at in this input, which is what the handlers saw last. The commit alone
 * edits its own copy, so the copy still holds what the list showed before the input.
 * @param state - The state before the commit.
 * @param id - A list that left its empty end out before the input.
 * @returns The number of rows.
 */
export function readShownEnd(state: State, id: number): number {
  return readEndBefore(state, id, {
    twin: state.twin[id],
    places: undefined,
    end: state.twinEnd[id],
  });
}
