import { isPlainObject } from '@winglet/common-utils/filter';
import { removeUndefined, setDataProperty } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../../../structures/state/types/state';
import { isExtraKey } from '../../../../../../structures/state/utils/readings/isExtraKey';
import { markChanged } from '../../../../utils/cells/markChanged';
import { createContainers } from '../../../../utils/install/createContainers';
import { noteReceived } from '../../../../utils/install/noteReceived';
import { setObjectSource } from '../../../../utils/install/setObjectSource';

/**
 * Write one key an object owns, or give an object without a source an empty one, and leave its declared
 * children as they are. The record of a hidden object is parked like any other value written there.
 * @param state - The state inside the caller's input.
 * @param id - The object.
 * @param value - The value of the key, `undefined` to remove it; the record itself without a key.
 * @param key - The key, or null for the object's own source.
 */
export function writeOwnRecord(
  state: State,
  id: number,
  value: unknown,
  key: string | null,
): void {
  createContainers(state, id);
  const slot = state.slot[id];
  if (state.live[id] && key === null) {
    noteReceived(state, id, []);
    return setObjectSource(state, id, value);
  }
  const source = state.work.parked.get(slot)?.value ?? state.stored[slot];
  const record: Record<string, unknown> = {};
  if (isPlainObject(source))
    for (const name of Object.keys(source))
      if (isExtraKey(state, id, source, name))
        setDataProperty(record, name, source[name]);
  if (key !== null && value === undefined) delete record[key];
  else if (key !== null)
    setDataProperty(
      record,
      key,
      removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS),
    );
  state.ownRecords.add(record);
  if (!state.live[id])
    return void state.work.parked.set(slot, { value: record, isPartial: true });
  if (key !== null && state.work.received.has(id))
    noteReceived(state, id, [key]);
  // The record keeps every other key of the source, so only this one changes what the object shows.
  setObjectSource(state, id, record, true, key === null ? undefined : [key]);
  markChanged(state, id);
}
