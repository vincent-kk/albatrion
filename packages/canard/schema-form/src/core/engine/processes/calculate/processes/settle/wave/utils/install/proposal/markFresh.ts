import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { Proposal } from '../../../types/proposal';

/**
 * Mark the objects of a value that replace nothing, or what an earlier write of the wave had ended. An object that takes
 * the place of an object goes on with it, and each object inside is compared on its own.
 * @param fresh - The marked objects; gains those of the value.
 * @param value - The value a write gives.
 * @param former - What the proposal had at the address.
 */
export function markFresh(
  fresh: Proposal['fresh'],
  value: unknown,
  former: unknown,
): void {
  if (!isPlainObject(value)) return;
  if (!isPlainObject(former) || fresh.has(former)) {
    fresh.add(value);
    return;
  }
  for (const key of Object.keys(value))
    markFresh(fresh, value[key], getOwnProperty(former, key));
}
