import type { State } from '../../../../structures/state/types/state';
import { readKeyPath } from '../../../../structures/state/utils/readings/readOwnKey/readKeyPath';
import { enqueueReaders } from '../queue/enqueueReaders';

/**
 * Queue the expressions that read a name no declaration offers below an object whose record changes or shows.
 * @param state - The state; the readers join their queues.
 * @param id - The object, at any of its layouts.
 * @param before - The record it showed.
 * @param after - The record it shows now.
 * @param changed - The keys that can differ between the records; without them the keys of both are compared.
 */
export function touchKeyReaders(
  state: State,
  id: number,
  before: unknown,
  after: unknown,
  changed?: Iterable<string>,
): void {
  const slot = state.slot[id];
  const { keysBelow, keyAddresses } = state.template[slot];
  const byName = keysBelow?.get(state.local[slot]);
  if (!byName) return;
  for (const name of changed ?? listNames(before, after))
    for (const key of byName.get(name) ?? []) {
      const { steps } = keyAddresses!.get(key)!;
      if (readKeyPath(before, steps) !== readKeyPath(after, steps))
        enqueueReaders(state, state.instanceMap[slot][key]);
    }
}
/** The keys of both records. */
const listNames = (before: unknown, after: unknown): Set<string> =>
  new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
