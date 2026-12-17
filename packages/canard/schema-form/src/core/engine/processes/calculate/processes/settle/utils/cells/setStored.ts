import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set a slot's stored source, journaled, keeping its first-touch value for the operation.
 * @param state - The state; writes `stored` and the source-touch lists.
 * @param at - An address slot.
 * @param value - The source to store, already copied on entry.
 */
export function setStored(state: State, at: number, value: unknown) {
  const before = state.stored[at];
  if (!Object.is(before, value)) journalWrite(state, state.stored, at, before);
  state.markSource(state, at);
  state.stored[at] = value;
}
