import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { setDataProperty } from '@winglet/common-utils/object';

import type { State } from '../../../../structures/state/types/state';
import { isExtraKey } from '../../../../structures/state/utils/readings/isExtraKey';

/**
 * Read the keys an object shows from a record without a field. A record still stored as it was loaded holds the portions
 * of the fields too, which are left out.
 * @param state - The state; reads which records are divided.
 * @param id - The object.
 * @param record - A source it held or will hold. One that is no plain object, such as a list, shows no key.
 * @param names - The keys to look at; all of the record when left out.
 * @returns A new record of the keys that are the object's own.
 */
export function readOwnKeys(
  state: State,
  id: number,
  record: unknown,
  names?: readonly string[],
): Record<string, unknown> {
  const own: Record<string, unknown> = {};
  if (!isPlainObject(record)) return own;
  const keys =
    names?.filter((name) => hasOwnProperty(record, name)) ??
    Object.keys(record);
  for (const key of keys)
    if (isExtraKey(state, id, record, key))
      setDataProperty(own, key, record[key]);
  return own;
}
