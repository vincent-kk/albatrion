import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { State } from '../../../../../structures/state/types/state';

/**
 * Read what an output holds at the place of a field: a row at its position, any other child under its name.
 * @param state - The state; reads the position of a row and the name of a child.
 * @param id - A field occurrence.
 * @param around - An output of the container around it, whichever input it is from.
 * @returns The value at the place, or undefined where nothing stands.
 */
export function readPlace(state: State, id: number, around: unknown): unknown {
  if (Array.isArray(around)) return around[state.pos[state.slot[id]]];
  const key = state.template[id].key[state.local[id]];
  return isPlainObject(around) && hasOwnProperty(around, key)
    ? Reflect.get(around, key)
    : undefined;
}
