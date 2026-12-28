import { isArray } from '@winglet/common-utils/filter';

import type { Twin } from '../../../../structures/state/types/formerOutput';

/**
 * Set one place of a twin. A name that loses its value stays where it is and is left out of every copy (`exposeOutput`), so it
 * returns to its place in the order of the declaration.
 * @param twin - The twin, edited in place. An object has the name as its own.
 * @param place - A position, or the name of a declared child.
 * @param value - The value that shows there; undefined where nothing does.
 */
export function setPlace(
  twin: Twin,
  place: string | number,
  value: unknown,
): void {
  if (isArray(twin)) twin[Number(place)] = value;
  else if ((twin[place] === undefined) === (value === undefined))
    twin[place] = value;
  else
    Object.defineProperty(twin, place, {
      value,
      enumerable: value !== undefined,
      configurable: true,
      writable: true,
    });
}
