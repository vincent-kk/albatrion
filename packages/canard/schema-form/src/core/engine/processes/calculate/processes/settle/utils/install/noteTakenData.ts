import type { State } from '../../../../structures/state/types/state';
import { setGiven } from './setGiven';

/**
 * Note that a write takes the data of the form itself away. The form then has no value, while one that was never given any starts with
 * an empty container.
 * @param state - The form before the write; reads what is stored at the root.
 * @param id - The occurrence that is written.
 * @param value - What is written there.
 */
export function noteTakenData(state: State, id: number, value: unknown): void {
  if (value !== undefined || state.parent[id] >= 0) return;
  if (state.stored[state.slot[id]] !== undefined) setGiven(state, true);
}
