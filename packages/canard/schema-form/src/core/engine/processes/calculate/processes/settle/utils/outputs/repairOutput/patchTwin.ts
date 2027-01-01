import { isArray } from '@winglet/common-utils/filter';

import type {
  FormerOutput,
  Twin,
  TwinColumn,
} from '../../../../../structures/state/types/formerOutput';
import type { State } from '../../../../../structures/state/types/state';
import { OUTPUT_COLUMNS } from '../../../constants/outputColumns';
import { isSamePlace } from '../isSamePlace';
import { setPlace } from '../setPlace';

/**
 * Set the places of the children that changed in a twin whose shape still holds. A child of an object that places nothing
 * keeps its reserved place, so its key returns where the declaration has it.
 * @param state - The state; reads the children's outputs and placement.
 * @param twin - The twin, edited in place.
 * @param children - The children.
 * @param column - Which outputs the twin belongs to.
 * @param former - Gains what a place held before, when somebody compares with it later.
 * @returns Whether some placed value differs from the one before.
 */
export function patchTwin(
  state: State,
  twin: Twin,
  children: Iterable<number>,
  column: TwinColumn,
  former?: FormerOutput,
): boolean {
  const outputs = state[OUTPUT_COLUMNS[column]];
  let isChanged = false;
  for (const child of children) {
    const place = isArray(twin)
      ? state.pos[state.slot[child]]
      : state.template[child].key[state.local[child]];
    const before: unknown = Reflect.get(twin, place);
    const value = state.placeChild[child](state, child, outputs);
    if (Object.is(before, value)) continue;
    if (former && !former.places?.has(place))
      (former.places ??= new Map<string | number, unknown>()).set(place, before);
    isChanged ||= !isSamePlace(state, child, before, value, column);
    if (before !== undefined && value !== undefined)
      Reflect.set(twin, place, value);
    else setPlace(twin, place, value);
  }
  return isChanged;
}
