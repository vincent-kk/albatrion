import { setDataProperty } from '@winglet/common-utils/object';

import type { State } from '../../../../structures/state/types/state';
import { copyOwnRecord } from './copyOwnRecord';
import { createContainers } from './createContainers';
import { setObjectSource } from './setObjectSource';

/**
 * Write keys an object owns and leave its declared children as they are. The record is copied once for all of them. The
 * record of a hidden object is parked like any other value written there.
 * @param state - The state inside an input.
 * @param id - The object.
 * @param changes - Each key once, with its value, copied on entry; `undefined` removes the key.
 */
export function writeOwnKeys(
  state: State,
  id: number,
  changes: readonly (readonly [key: string, value: unknown])[],
): void {
  createContainers(state, id);
  const record = copyOwnRecord(state, id);
  for (const [key, value] of changes)
    if (value === undefined) delete record[key];
    else setDataProperty(record, key, value);
  if (!state.live[id])
    return void state.work.parked.set(state.slot[id], {
      value: record,
      isPartial: true,
    });
  // The record keeps every other key of the source, so only these change what the object shows.
  setObjectSource(
    state,
    id,
    record,
    changes.map(([key]) => key),
  );
}
