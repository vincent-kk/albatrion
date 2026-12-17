import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../queue/enqueue';

/**
 * Wake exact type-selecting reads of a changed source or admission.
 * @param state - The active state operation.
 * @param slot - The source's mounted slot.
 */
export function enqueueRawReaders(state: State, slot: number): void {
  const graph = state.template[slot];
  const readers = graph?.rawReaders?.get(state.local[slot]);
  const instance = state.instanceMap[slot];
  if (readers) for (const local of readers) {
    const id = instance[local];
    if (state.instanceMap[id] === instance) enqueue(state, id);
  }
}
