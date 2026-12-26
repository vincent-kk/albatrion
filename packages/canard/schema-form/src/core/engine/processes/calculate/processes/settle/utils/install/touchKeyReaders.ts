import type { State } from '../../../../structures/state/types/state';
import { readKeyPath } from '../../../../structures/state/utils/readings/readOwnKey/readKeyPath';
import { enqueueReaders } from '../queue/enqueueReaders';

/**
 * Queue the expressions that read at or below a name no declaration offers.
 * @param state - The state; the readers join their queues.
 * @param id - The object, at any of its layouts.
 * @param name - The key that changes.
 * @param before - The record the object showed.
 * @param after - The record it shows now.
 */
export function touchKeyReaders(
  state: State,
  id: number,
  name: string,
  before: unknown,
  after: unknown,
): void {
  const slot = state.slot[id];
  const { keysBelow, keyAddresses } = state.template[slot];
  for (const key of keysBelow?.get(state.local[slot])?.get(name) ?? []) {
    const { steps } = keyAddresses!.get(key)!;
    if (readKeyPath(before, steps) !== readKeyPath(after, steps))
      enqueueReaders(state, state.instanceMap[slot][key]);
  }
}
