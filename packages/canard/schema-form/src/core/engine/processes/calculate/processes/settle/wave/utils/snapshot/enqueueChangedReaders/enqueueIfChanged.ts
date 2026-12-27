import { CELL } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { readShownFact } from '../../../../utils/equations/selection/readShownFact';
import { enqueue } from '../../../../utils/queue/enqueue';
import { enqueueAddressReaders } from '../../../../utils/queue/enqueueAddressReaders';

/**
 * Queue the readers of an address whose argument differs from the snapshot. A position cell keeps what a field shows and
 * compares it itself.
 * @param state - The state; the readers join their queues.
 * @param id - An occurrence at the address, or a name no declaration offers.
 */
export function enqueueIfChanged(state: State, id: number): void {
  for (const reader of state.extReaders[id] ?? [])
    if (state.kind[reader] === CELL) enqueue(state, reader);
  if (!Object.is(readShownFact(state.snapshot, id), readShownFact(state, id)))
    enqueueAddressReaders(state, id);
}
