import { isArray } from '@winglet/common-utils/filter';

import type {
  Twin,
  TwinColumn,
} from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { isSamePlace } from './isSamePlace';

/**
 * Tell whether a twin made anew shows what the one it replaced did: the same length, or the same names in the same order,
 * and the same value at each place (`isSamePlace`).
 * @param state - The state, before the open input publishes.
 * @param id - The container.
 * @param before - The former twin.
 * @param now - The twin it has.
 * @param column - Which outputs the twins belong to.
 * @returns Whether both show the same output.
 */
export function isSameTwin(
  state: State,
  id: number,
  before: Twin,
  now: Twin,
  column: TwinColumn,
): boolean {
  if (isArray(before) || isArray(now))
    return (
      isArray(before) &&
      isArray(now) &&
      before.length === now.length &&
      before.every(
        (value, position) =>
          Object.is(value, now[position]) ||
          isSamePlace(
            state,
            state.items[id]![position],
            value,
            now[position],
            column,
          ),
      )
    );
  const names = Object.keys(before);
  const current = Object.keys(now);
  if (names.length !== current.length) return false;
  const declared =
    state.contentTemplate[id].childByKey[state.contentLocal[id]]!;
  return names.every((name, index) => {
    if (name !== current[index]) return false;
    if (Object.is(before[name], now[name])) return true;
    const first = declared.get(name)?.[0];
    const child = first === undefined ? first : state.contentMap[id][first];
    return isSamePlace(state, child, before[name], now[name], column);
  });
}
