import { isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * Divide a value written to an object: the keys whose name belongs to a field go with the field, the object keeps the
 * others as its own record.
 * @param state - The state; the result joins `ownRecords`.
 * @param id - The object.
 * @param value - The written value. One that is no plain object is returned as it is.
 * @param belongsToField - Whether a declared name belongs to its field now, asked with the first occurrence there.
 * @returns The record of the object's own keys.
 */
export function keepOwnKeys(
  state: State,
  id: number,
  value: unknown,
  belongsToField: (state: State, child: number) => boolean,
): unknown {
  if (!isPlainObject(value)) return value;
  const declared = state.template[id].childByKey[state.local[id]]!;
  const map = state.instanceMap[id];
  const names = Object.keys(value);
  let record: Record<string, unknown> = value;
  // A record without declared names can be shared: no layout divides it in another way.
  if (names.some((name) => declared.has(name))) {
    record = {};
    for (const name of names) {
      const first = map[declared.get(name)?.[0] ?? -1];
      if (
        first === undefined ||
        (state.kind[first] !== VIRTUAL && !belongsToField(state, first))
      )
        setDataProperty(record, name, value[name]);
    }
  }
  state.ownRecords.add(record);
  return record;
}
