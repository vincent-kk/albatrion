import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, setDataProperty } from '@winglet/common-utils/object';

/**
 * Keep what an appearing field brought at a name or a position without a field, and let a rule add what it did not
 * bring there: names of an object, and rows of a list that are empty.
 * @param brought - The protected value, undefined when the field brought none.
 * @param proposed - What the rule asks for at the same address.
 * @returns The value to install, the proposal itself when nothing is protected.
 */
export function joinHeld(brought: unknown, proposed: unknown): unknown {
  if (brought === undefined) return proposed;
  if (isPlainObject(brought) && isPlainObject(proposed)) {
    const joined: Record<string, unknown> = { ...brought };
    for (const key of Object.keys(proposed))
      setDataProperty(
        joined,
        key,
        joinHeld(getOwnProperty(brought, key), proposed[key]),
      );
    return joined;
  }
  if (Array.isArray(brought) && Array.isArray(proposed))
    return Array.from(brought, (row, index) => joinHeld(row, proposed[index]));
  return brought;
}
