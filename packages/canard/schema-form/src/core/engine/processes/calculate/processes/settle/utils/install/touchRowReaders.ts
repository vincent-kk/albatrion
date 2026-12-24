import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { markChanged } from '../cells/markChanged';
import { enqueueAddressReaders } from '../queue/enqueueAddressReaders';
import { touchUnownedReaders } from './touchUnownedReaders';

/**
 * Let the array and the conditions that read a row, or an address in it, see that the array starts or stops to hold the
 * value of the row.
 * @param state - The state; the readers join their queues.
 * @param slot - The slot of the row.
 * @param before - The value the array held.
 * @param after - The value it holds now.
 */
export function touchRowReaders(
  state: State,
  slot: number,
  before: unknown,
  after: unknown,
): void {
  enqueueAddressReaders(state, slot);
  const map = state.instanceMap[slot];
  for (const local of state.selectionAt[slot]?.twins ?? [])
    if (state.kind[map[local]] === OBJECT)
      touchUnownedReaders(state, map[local], before, after);
  const array = state.parent[slot];
  if (state.live[array]) markChanged(state, array);
}
