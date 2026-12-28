import type { State } from '../../../../../../structures/state/types/state';

/**
 * Tell whether a list has a value at a position a rule writes to: in the length it was given earlier in this wave, and
 * in the one it has after protection.
 * @param state - The state in the reaction phase; read only.
 * @param array - The list.
 * @param position - The position.
 * @returns Whether the write goes on into the row.
 */
export function hasPosition(
  state: State,
  array: number,
  position: number,
): boolean {
  const count = state.members[array];
  return (
    position < count &&
    position < (state.work.writtenExtents.get(array) ?? count)
  );
}
