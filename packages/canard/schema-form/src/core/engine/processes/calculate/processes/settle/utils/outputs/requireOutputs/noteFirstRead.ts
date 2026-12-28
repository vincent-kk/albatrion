import type { State } from '../../../../../structures/state/types/state';

/**
 * List a container or a position cell that gets its first reader. One listed before moves to the end, because what lies
 * below it may have been listed since and is built first.
 * @param state - The state; the occurrence is the last one of `newlyRead`.
 * @param id - The container or the cell.
 */
export function noteFirstRead({ work: { newlyRead } }: State, id: number): void {
  newlyRead.delete(id);
  newlyRead.add(id);
}
