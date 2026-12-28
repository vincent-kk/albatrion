import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { FormReading } from '../../types/formReading';
import { isExtraKey } from './isExtraKey';

/**
 * Tell whether the output of an object shows a name because the object itself holds it (`isExtraKey`). One name is asked of
 * the stored record, so asking for every declared name of an object takes no list of the names it holds.
 * @param state - The state; reads the stored record.
 * @param id - An object occurrence.
 * @param name - A name.
 * @returns False for a name that only a field can show, and for an object without a plain record.
 */
export function ownsName(
  state: FormReading,
  id: number,
  name: string,
): boolean {
  const record = state.stored[state.slot[id]];
  return (
    isPlainObject(record) &&
    hasOwnProperty(record, name) &&
    isExtraKey(state, id, record, name)
  );
}
