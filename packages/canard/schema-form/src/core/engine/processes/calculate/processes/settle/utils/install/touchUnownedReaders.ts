import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { State } from '../../../../structures/state/types/state';
import { enqueueAddressReaders } from '../queue/enqueueAddressReaders';
import { touchKeyReaders } from './touchKeyReaders';

/**
 * Queue the expressions that read an address where an object now holds another value of its own.
 * @param state - The state; the readers join their queues.
 * @param id - The object.
 * @param before - The record it held.
 * @param after - The record it holds.
 * @param changed - The keys that can differ between the records, from a writer that changes these only; without them the
 *   keys of both records are compared.
 */
export function touchUnownedReaders(
  state: State,
  id: number,
  before: unknown,
  after: unknown,
  changed?: readonly string[],
): void {
  const [old, next] = [before, after].map((value) =>
    isPlainObject(value) ? value : {},
  );
  const names = changed ?? new Set([...Object.keys(old), ...Object.keys(next)]);
  touchKeyReaders(state, id, old, next, names);
  const declared = state.template[id].childByKey[state.local[id]];
  if (!declared) return;
  const map = state.instanceMap[id];
  for (const name of names) {
    const [former, value] = [
      getOwnProperty(old, name),
      getOwnProperty(next, name),
    ];
    if (former === value) continue;
    for (const child of declared.get(name) ?? []) {
      enqueueAddressReaders(state, map[child]);
      touchUnownedReaders(state, map[child], former, value);
    }
  }
}
