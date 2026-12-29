import type { State } from '../../../../structures/state/types/state';
import { forgetFormula } from './forgetFormula';
import { forgetHandler } from './forgetHandler';

/**
 * Drop what the rules of an address last observed, so that the next observation counts as their first one.
 * @param state - The state; the observations are journaled.
 * @param slot - The address slot of a field that left or starts over.
 */
export function forgetObservation(state: State, slot: number): void {
  // Every field that starts over comes through here, and most have neither.
  if (state.key[slot] !== undefined) forgetFormula(state, slot);
  if (state.injectKey[slot] !== undefined) forgetHandler(state, slot);
}
