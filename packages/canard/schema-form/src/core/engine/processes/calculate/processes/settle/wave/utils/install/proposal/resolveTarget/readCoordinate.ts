import { isArray } from '@winglet/common-utils/filter';

import { isCanonicalArrayIndex } from '@/schema-form/core/engine/foundations/utils/paths/isCanonicalArrayIndex';
import {
  K_ARRAY,
  K_OBJECT,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/utils/kinds/kindBits';

/**
 * Tell a key from a position. The model's `Route.coordinate`: a list has canonical positions alone, and where both an
 * object and a list can stand the value decides, an object while there is no list.
 * @param kinds - The kinds the declarations of the address accept together.
 * @param value - What stands at the address.
 * @param name - The name that follows it.
 * @returns A key, a position, or undefined where the name has no place.
 */
export function readCoordinate(
  kinds: number,
  value: unknown,
  name: string,
): string | number | undefined {
  const canTakeObject = (kinds & K_OBJECT) !== 0;
  if ((kinds & K_ARRAY) !== 0 && (!canTakeObject || isArray(value)))
    return isCanonicalArrayIndex(name) ? Number(name) : undefined;
  return canTakeObject ? name : undefined;
}
