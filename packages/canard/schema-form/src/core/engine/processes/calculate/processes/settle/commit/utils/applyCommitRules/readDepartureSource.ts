import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { readExit } from './readExit';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Read a departing field's inherited portion without installing it.
 * @param state - The state holding the selected departure settings.
 * @param owner - The closest departing field with its own setting.
 * @param path - Relative keys in reverse order.
 * @param replacements - Defined registered resolver results.
 * @returns Its replacement at the address, or undefined for a clear or missing portion.
 */
export function readDepartureSource(state: State, owner: number, path: readonly string[], replacements: ReadonlyMap<number, unknown> | undefined): unknown {
  const exit = readExit(state, owner);
  if (exit.unset === true) return undefined;
  let value = replacements?.has(owner) ? replacements.get(owner) : exit.inactiveValue;
  for (let index = path.length - 1; index >= 0; index--) {
    if (isArray(value)) value = value[Number(path[index])];
    else if (isPlainObject(value)) value = getOwnProperty(value, path[index]);
    else return undefined;
  }
  return value;
}
