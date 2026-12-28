import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';

/**
 * Tell whether the object a container published still shows what its twin holds. A consumer can have written into the
 * object, and then the container does not hand it out again, although its value is the one it had.
 * @param state - The state at commit, before it publishes; the outputs below the container are settled.
 * @param id - A container that ends the input as it began (`isFormerOutput`).
 * @param children - The occurrences whose places the input visited; null where it built the container in full, and then the
 *   whole object is compared, the order of its names included.
 * @returns False where the input finds something the consumer changed.
 */
export function showsTwin(
  state: State,
  id: number,
  children: Iterable<number> | null,
): boolean {
  const twin = state.twin[id];
  const published = state.published[id];
  if (children === null) return isSameOutput(published, twin);
  for (const child of children) {
    const place = isArray(twin)
      ? state.pos[state.slot[child]]
      : state.template[child].key[state.local[child]];
    if (
      !isSameOutput(
        Reflect.get(Object(published), place),
        Reflect.get(Object(twin), place),
      )
    )
      return false;
  }
  return true;
}
