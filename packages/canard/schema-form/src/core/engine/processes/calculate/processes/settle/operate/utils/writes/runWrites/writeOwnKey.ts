import { removeUndefined, setDataProperty } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../../../structures/state/types/state';
import { createContainers } from '../../../../utils/install/createContainers';
import { noteReceived } from '../../../../utils/install/noteReceived';
import { setObjectSource } from '../../../../utils/install/setObjectSource';
import { copyOwnRecord } from './copyOwnRecord';

/**
 * Write one key an object owns and leave its declared children as they are. The record of a hidden object is parked
 * like any other value written there.
 * @param state - The state inside the caller's input.
 * @param id - The object.
 * @param key - The key.
 * @param value - Its value, `undefined` to remove it.
 */
export function writeOwnKey(
  state: State,
  id: number,
  key: string,
  value: unknown,
): void {
  createContainers(state, id);
  const record = copyOwnRecord(state, id);
  if (value === undefined) delete record[key];
  else
    setDataProperty(
      record,
      key,
      removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS),
    );
  if (!state.live[id])
    return void state.work.parked.set(state.slot[id], {
      value: record,
      isPartial: true,
    });
  if (state.work.received.has(id)) noteReceived(state, id, [key]);
  // The record keeps every other key of the source, so only this one changes what the object shows.
  setObjectSource(state, id, record, [key]);
}
