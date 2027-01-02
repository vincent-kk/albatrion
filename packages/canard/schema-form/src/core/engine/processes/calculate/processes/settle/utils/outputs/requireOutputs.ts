import { CELL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { listReadPlaces } from '../positions/listReadPlaces';
import { hasReaders } from '../queue/hasReaders';
import { queueOutputs } from './requireOutputs/queueOutputs';
import { noteFirstRead } from './requireOutputs/noteFirstRead';

/**
 * Have the outputs a rule is about to read, itself or through a position cell, built at the next publication, where
 * nothing has kept them so far. A cell nothing read holds a former value as well, and it is read again for its first
 * reader.
 * @param state - The state, before the reader is registered; the containers and the cell join their queues.
 * @param target - The occurrence that is going to be read, a position cell among them.
 */
export function requireOutputs(state: State, target: number): void {
  if (state.kind[target] !== CELL) return queueOutputs(state, target);
  if (hasReaders(state, target)) return;
  for (const place of listReadPlaces(state, target)) queueOutputs(state, place);
  state.work.cellQueue.add(target);
  noteFirstRead(state, target);
}
