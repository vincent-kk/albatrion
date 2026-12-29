import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Drop what the formula of an address last observed, so that the next one to apply there counts as new. The note of the
 * handler of the same field stays: the field is still the one it saw.
 * @param state - The state; the observation is journaled.
 * @param slot - The address slot of a field that left, starts over or has no formula any more.
 * @returns Whether there was an observation to drop.
 */
export function forgetFormula(state: State, slot: number): boolean {
  if (state.key[slot] === undefined) return false;
  journalWrite(state, 'key', slot);
  state.key[slot] = undefined;
  return true;
}
