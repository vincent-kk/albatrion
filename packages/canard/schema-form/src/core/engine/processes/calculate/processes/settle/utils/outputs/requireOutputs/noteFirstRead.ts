import type { State } from '../../../../../structures/state/types/state';

/**
 * List a container or a position cell that gets its first reader. One listed before moves to the end, because what lies
 * below it may have been listed since and is built first.
 * @param state - The state; the occurrence is the last one of `newlyReadContainers`.
 * @param id - The container or the cell.
 */
export function noteFirstRead({ work: { newlyReadContainers } }: State, id: number): void {
  newlyReadContainers.delete(id);
  newlyReadContainers.add(id);
}
