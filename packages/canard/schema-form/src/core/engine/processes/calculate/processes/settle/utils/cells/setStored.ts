import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set a slot's stored source, journaled, keeping its first-touch value for the operation. What waits at the address without a field is
 * not touched: whoever knows whether the container there goes on ends it (`endWaiting`, `settleCuts`).
 * @param state - The state; writes `stored` and the source-touch lists.
 * @param at - An address slot.
 * @param value - The source to store, already copied on entry.
 * @param names - The names of the record the write changes, from a writer that keeps every other one.
 */
export function setStored(
  state: State,
  at: number,
  value: unknown,
  names?: readonly string[],
) {
  if (!Object.is(state.stored[at], value))
    journalWrite(state, 'stored', at, names);
  state.markSource(state, at);
  state.stored[at] = value;
}
