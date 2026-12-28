/** Membership after one flush, indexed by slot, position and changed cell. */
export type WatchChanges = Map<number, Map<number, Map<number, boolean>>>;

/**
 * Collect one changed membership without copying the other watchers of the same position.
 * @param changes - Pending registrations for the current flush.
 * @param slot - Shared address of the list and its twins.
 * @param position - Row number named by the address.
 * @param cell - A reader entering or leaving this position.
 * @param isOn - Whether to include the cell in the next list.
 */
export function recordWatchChange(
  changes: WatchChanges,
  slot: number,
  position: number,
  cell: number,
  isOn: boolean,
): void {
  const positions =
    changes.get(slot) ?? new Map<number, Map<number, boolean>>();
  const cells = positions.get(position) ?? new Map<number, boolean>();
  cells.set(cell, isOn);
  positions.set(position, cells);
  changes.set(slot, positions);
}
