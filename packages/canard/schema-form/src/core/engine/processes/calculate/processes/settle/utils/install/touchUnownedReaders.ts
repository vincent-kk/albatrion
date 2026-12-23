import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { CELL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { enqueueReaders } from '../queue/enqueueReaders';
import { touchKeyReaders } from './touchKeyReaders';

/**
 * Queue the conditions that read an address where an object now holds another value of its own.
 * @param state - The state; the readers join their queues.
 * @param id - The object.
 * @param before - The record it held.
 * @param after - The record it holds.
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
  touchKeyReaders(state, id, old, next);
  const declared = state.template[id].childByKey[state.local[id]];
  if (!declared) return;
  const map = state.instanceMap[id];
  for (const name of new Set([...Object.keys(old), ...Object.keys(next)])) {
    const [former, value] = [
      getOwnProperty(old, name),
      getOwnProperty(next, name),
    ];
    if (former === value) continue;
    for (const child of declared.get(name) ?? []) {
      enqueueReaders(state, map[child]);
      // A position keeps reading as absent, so what reads it is not queued through it.
      for (const reader of state.extReaders[map[child]] ?? [])
        if (state.kind[reader] === CELL) enqueueReaders(state, reader);
      touchUnownedReaders(state, map[child], former, value);
    }
  }
}
