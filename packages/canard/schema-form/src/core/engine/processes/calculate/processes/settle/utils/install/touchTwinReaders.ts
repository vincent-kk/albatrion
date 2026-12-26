import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { touchUnownedReaders } from './touchUnownedReaders';

/**
 * Queue the conditions that read below an address whose value changes, whichever of its types declares what they read.
 * @param state - The state; the readers join their queues.
 * @param id - Any occurrence of the address.
 * @param before - The value it showed.
 * @param after - The value it shows now.
 */
export function touchTwinReaders(
  state: State,
  id: number,
  before: unknown,
  after: unknown,
): void {
  const map = state.instanceMap[id];
  for (const local of state.selectionAt[id]?.twins ?? [])
    if (state.kind[map[local]] === OBJECT)
      touchUnownedReaders(state, map[local], before, after);
}
