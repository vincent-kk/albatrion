import { isArray } from '@winglet/common-utils/filter';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { readShownValue } from '../structure/readShownValue';

/**
 * Tell whether a value lies in a list whose rows no condition has read, because the form shows no list at its address: a
 * field of another type stands there, or a field keeps the list hidden. The rows are kept as they were given.
 * @param form - The form, before its layout follows the conditions.
 * @param id - The object or the list.
 * @returns Whether the value lies in such a list.
 */
export function isKeptByField(form: FormReading, id: number): boolean {
  let list = form.parent[id];
  while (list >= 0 && form.kind[list] !== ARRAY) list = form.parent[list];
  return list >= 0 && !isArray(readShownValue(form, list));
}
