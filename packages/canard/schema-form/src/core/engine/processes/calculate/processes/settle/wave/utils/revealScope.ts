import type { State } from '../../../../structures/state/types/state';
import { revealAddress } from './revealScope/revealAddress';

/**
 * Show every field of a loaded subtree that no fragment has to be chosen for, so its conditions first read the loaded
 * data as it stands, before any default and whether or not a field will stay visible. Every field starts over: its rules have observed nothing. The
 * first layout step then hides what the conditions exclude. A field past the depth limit is left to that step, because its
 * conditions may keep it closed.
 * @param state - The state after the data was stored; lists the fields as entering, and for the layout step where
 *   something but the data decides which of them stay.
 * @param id - The root of the subtree, at any of the occurrences of its address.
 */
export function revealScope(state: State, id: number): void {
  revealAddress(state, id);
  // Measured on the loaded data. The first step measures again, on the form its conditions read.
  state.work.reaches.clear();
}
