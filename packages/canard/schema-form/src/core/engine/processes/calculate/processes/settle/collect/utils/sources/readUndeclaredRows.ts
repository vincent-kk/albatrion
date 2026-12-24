import { isSameValueZero } from '@winglet/common-utils/lib';

import type { State } from '../../../../../structures/state/types/state';

/**
 * Read what an array holds past its prefix when no `items` declares those positions (contract `Reading.extras`).
 * @param state - The state; reads the stored sources.
 * @param id - An array with an item template.
 * @param previous - The extras of its last reading, returned when nothing differs.
 * @returns The values in position order, or undefined when there are none.
 */
export function readUndeclaredRows(
  state: State,
  id: number,
  previous: unknown,
): readonly unknown[] | undefined {
  if (!state.template[id].template[state.local[id]]?.isUndeclared)
    return undefined;
  const from = state.template[id].prefix[state.local[id]]?.length ?? 0;
  const rows = state.items[id]!.slice(from, state.members[id]);
  if (rows.length === 0) return undefined;
  const values = rows.map((row) => state.stored[state.slot[row]]);
  const isSame =
    Array.isArray(previous) &&
    previous.length === values.length &&
    values.every((value, index) => isSameValueZero(value, previous[index]));
  return isSame ? previous : Object.freeze(values);
}
