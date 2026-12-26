import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { State } from '../../../../structures/state/types/state';
import { enqueueAddressReaders } from '../queue/enqueueAddressReaders';
import { touchKeyReaders } from './touchKeyReaders';

/**
 * Queue the expressions that read an address where an object or a list now shows another value without a field.
 * @param state - The state; the readers join their queues.
 * @param id - The object or the list.
 * @param before - The value it showed.
 * @param after - The value it shows. Only the keys, or the positions, of the two are compared.
 */
export function touchUnownedReaders(
  state: State,
  id: number,
  before: unknown,
  after: unknown,
): void {
  if (state.kind[id] === ARRAY) return touchRows(state, id, before, after);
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
/** Queue the expressions that read a row of a list, or below it, where the row shows another value. */
function touchRows(
  state: State,
  list: number,
  before: unknown,
  after: unknown,
): void {
  const [old, next] = [before, after].map((value) =>
    isArray(value) ? value : EMPTY_LIST,
  );
  const rows = state.items[list]!;
  // The rows are not walked for values that hold none: most lists have no reader below them.
  const length = Math.min(rows.length, Math.max(old.length, next.length));
  for (let index = 0; index < length; index++) {
    const row = rows[index];
    if (old[index] === next[index]) continue;
    enqueueAddressReaders(state, row);
    const map = state.instanceMap[row];
    for (const local of state.selectionAt[row]?.twins ?? [state.local[row]])
      touchUnownedReaders(state, map[local], old[index], next[index]);
  }
}
