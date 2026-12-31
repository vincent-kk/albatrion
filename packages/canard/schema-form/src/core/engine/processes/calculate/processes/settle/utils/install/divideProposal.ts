import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, setDataProperty } from '@winglet/common-utils/object';

import type { State } from '../../../../structures/state/types/state';
import { isHeldKey } from './isHeldKey';
import { keepOwnKeys } from './keepOwnKeys';
import { readHeldRecord } from './readHeldRecord';
import { wasFieldKey } from './wasFieldKey';
import { wasFieldName } from './wasFieldName';

/**
 * Divide what a rule gives an object. A name that was a field's as the wave started goes with the field, and the object keeps the others.
 * A protected key that the object appeared with stays beside a hidden field of its name: the two are values of their own, and the key ends
 * once the field shows (`releaseKey`).
 * @param state - The state before the value is stored; the result joins `ownRecords`.
 * @param id - The object.
 * @param value - What the rule gives. One that is no plain object is returned as it is.
 * @returns The record of the object's own keys.
 */
export function divideProposal(
  state: State,
  id: number,
  value: unknown,
): unknown {
  const record = keepOwnKeys(state, id, value, wasFieldName);
  const slot = state.slot[id];
  const held = readHeldRecord(state, slot);
  const stored = state.stored[slot];
  if (!isPlainObject(record) || !isPlainObject(held) || !isPlainObject(stored))
    return record;
  for (const key of Object.keys(held))
    if (isHeldKey(state, id, held, key) && wasFieldKey(state, id, key))
      setDataProperty(record, key, getOwnProperty(stored, key));
  return record;
}
