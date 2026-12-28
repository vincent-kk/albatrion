import { isArray } from '@winglet/common-utils/filter';

import type {
  FormerOutput,
  Twin,
} from '../../../../../structures/state/types/formerOutput';
import type { State } from '../../../../../structures/state/types/state';
import { isSamePlace } from '../isSamePlace';
import { setPlace } from '../setPlace';

/**
 * Set the places of the children that changed in a twin whose shape still holds, and note what a place held before the open
 * input. A child of an object that places nothing keeps its reserved place, so its key returns where the declaration has
 * it.
 * @param state - The state; reads the children's solved values and placement.
 * @param twin - The twin, edited in place.
 * @param children - The children.
 * @param former - What the twin of the container held before the input; gains the places as long as it is this twin.
 * @returns Whether some placed value differs from the one before.
 */
export function patchTwin(
  state: State,
  twin: Twin,
  children: Iterable<number>,
  former: FormerOutput,
): boolean {
  let isChanged = false;
  for (const child of children) {
    const place = isArray(twin)
      ? state.pos[state.slot[child]]
      : state.template[child].key[state.local[child]];
    const before: unknown = Reflect.get(twin, place);
    const value = state.placeChild[child](state, child);
    if (Object.is(before, value)) continue;
    if (former.twin === twin && !former.places?.has(place))
      (former.places ??= new Map<string | number, unknown>()).set(place, before);
    isChanged ||= !isSamePlace(state, child, before, value);
    if (before !== undefined && value !== undefined)
      Reflect.set(twin, place, value);
    else setPlace(twin, place, value);
  }
  return isChanged;
}
