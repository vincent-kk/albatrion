import { setDataProperty } from '@winglet/common-utils/object';

import type { State } from '../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../structures/state/utils/selections/findLiveTwin';
import { copyOwnKeys } from './copyOwnKeys';
import { createContainers } from './createContainers';
import { setObjectSource } from './setObjectSource';

/**
 * Write keys an object owns and leave its declared children as they are. The record is copied once for all of them. The
 * record is parked like any other value written to an address that shows no field. One that shows another type holds the
 * keys all the same.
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
  const record = copyOwnKeys(state, id);
  for (const [key, value] of changes)
    if (value === undefined) delete record[key];
    else setDataProperty(record, key, value);
  if (findLiveTwin(state, id) < 0)
    return void state.work.parkedValues.set(state.slot[id], {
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
