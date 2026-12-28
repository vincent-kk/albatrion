import type { State } from '../../../../../../structures/state/types/state';
import { readShownFact } from '../../../../utils/equations/selection/readShownFact';
import { enqueueReaders } from '../../../../utils/queue/enqueueReaders';
import { hasReaders } from '../../../../utils/queue/hasReaders';

/**
 * Queue the readers of an address whose argument differs from the snapshot.
 * @param state - The state; the readers join their queues.
 * @param id - An occurrence at the address, or a name no declaration offers.
 */
export function enqueueIfChanged(state: State, id: number): void {
  if (!hasReaders(state, id)) return;
  if (!Object.is(readShownFact(state.snapshot, id), readShownFact(state, id)))
    enqueueReaders(state, id);
}
