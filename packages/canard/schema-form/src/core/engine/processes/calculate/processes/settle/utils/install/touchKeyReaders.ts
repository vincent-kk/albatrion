import type { State } from '../../../../structures/state/types/state';
import { readKeyPath } from '../../../../structures/state/utils/readings/readOwnKey/readKeyPath';
import { enqueueReaders } from '../queue/enqueueReaders';

/**
 * Queue the conditions that read a name no declaration offers below an object whose record changes or shows.
 * @param state - The state; the readers join their queues.
 * @param id - The object, at any of its layouts.
 * @param before - The record it showed.
 * @param after - The record it shows now.
 */
export function touchKeyReaders(
  state: State,
  id: number,
  before: unknown,
  after: unknown,
): void {
  const slot = state.slot[id];
  const { keysBelow, keyAddresses } = state.template[slot];
  for (const key of keysBelow?.get(state.local[slot]) ?? []) {
    const { steps } = keyAddresses!.get(key)!;
    if (readKeyPath(before, steps) !== readKeyPath(after, steps))
      enqueueReaders(state, state.instanceMap[slot][key]);
  }
}
