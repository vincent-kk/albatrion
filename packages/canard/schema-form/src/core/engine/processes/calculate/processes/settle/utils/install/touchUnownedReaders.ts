import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { State } from '../../../../structures/state/types/state';
import { enqueueAddressReaders } from '../queue/enqueueAddressReaders';
import { touchKeyReaders } from './touchKeyReaders';

/**
 * Queue the expressions that read an address where an object now shows another value without a field.
 * @param state - The state; the readers join their queues.
 * @param id - The object.
 * @param before - The keys it showed.
 * @param after - The keys it shows. Only the keys of the two records are compared.
 */
export function touchUnownedReaders(
  state: State,
  id: number,
  before: unknown,
  after: unknown,
): void {
  const [old, next] = [before, after].map((value) =>
    isPlainObject(value) ? value : {},
  );
  const declared = state.template[id].childByKey[state.local[id]];
  const map = state.instanceMap[id];
  for (const name of new Set([...Object.keys(old), ...Object.keys(next)])) {
    const [former, value] = [
      getOwnProperty(old, name),
      getOwnProperty(next, name),
    ];
    if (former === value) continue;
    touchKeyReaders(state, id, name, old, next);
    for (const child of declared?.get(name) ?? []) {
      enqueueAddressReaders(state, map[child]);
      touchUnownedReaders(state, map[child], former, value);
    }
  }
}
