import type { State } from '../../../../structures/state/types/state';
import { divideRecord } from './divideRecord';

/**
 * Divide the record of an object that shows, unless it holds only the keys the object owns already.
 * @param state - The state; journals the record and the cleared sources.
 * @param id - An object.
 */
export function divideWholeRecord(state: State, id: number): void {
  const source = state.stored[state.slot[id]];
  if (!state.ownRecords.has(Object(source))) divideRecord(state, id);
}
