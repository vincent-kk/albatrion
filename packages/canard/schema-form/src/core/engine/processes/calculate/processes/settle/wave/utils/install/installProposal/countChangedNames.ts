import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { isCanonicalArrayIndex } from '@/schema-form/core/engine/foundations/utils/paths/isCanonicalArrayIndex';

import {
  LEAF,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import { isContainer } from '../../../../../../structures/state/utils/values/isContainer';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import { isKept } from '../../../../utils/install/isKept';

/**
 * Compare the value a wave gives an address with what the form has there.
 * @param state - The state before the wave is installed; read only.
 * @param id - A live field.
 * @param names - The names below it.
 * @param value - The value the address will have.
 * @returns How many of the names lead to what changes, or -1 when nothing does. Below a field that shows no field, the
 *   whole field changes.
 */
export function countChangedNames(
  state: State,
  id: number,
  names: readonly string[],
  value: unknown,
): number {
  let at = id;
  for (const [index, name] of names.entries()) {
    const kind = state.kind[at];
    const source = state.stored[state.slot[at]];
    if (kind === LEAF)
      return holdsWithin(source, names, index, value) ? -1 : index;
    if (kind === OBJECT ? !isPlainObject(source) : !isArray(source))
      return names.length;
    const isPosition = kind !== OBJECT && isCanonicalArrayIndex(name);
    const row = isPosition ? state.items[at]?.[Number(name)] : undefined;
    const child =
      kind === OBJECT
        ? findLiveChild(state, at, name)
        : row === undefined
          ? -1
          : resolveLiveItem(state, row);
    if (child >= 0 && state.live[child]) {
      at = child;
      continue;
    }
    const isHeld =
      kind === OBJECT
        ? holdsWithin(source, names, index, value)
        : row !== undefined &&
          holdsWithin(state.ownRows[state.slot[row]], names, index + 1, value);
    return isHeld ? -1 : names.length;
  }
  return isKept(state, at, value) ? -1 : names.length;
}
/** Tell whether a value that no field divides has a value already at the names from a place on, with every container on the way. */
function holdsWithin(
  held: unknown,
  names: readonly string[],
  from: number,
  value: unknown,
): boolean {
  let end = held;
  for (let index = from; index < names.length; index++) {
    if (!isContainer(end)) return false;
    end = getOwnProperty(end, names[index]);
  }
  return isDeepSame(end, value);
}
