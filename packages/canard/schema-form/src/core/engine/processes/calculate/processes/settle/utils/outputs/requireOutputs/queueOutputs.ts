import type { State } from '../../../../../structures/state/types/state';
import { listUnreadContainers } from '../listUnreadContainers';
import { queueOutput } from '../queueOutput';
import { noteFirstRead } from './noteFirstRead';

/**
 * Queue the containers at an address and below it whose output nothing has read, a child before its container.
 * @param state - The state; the containers join `publishQueue` and `newlyReadContainers`.
 * @param id - An occurrence at the address.
 */
export function queueOutputs(state: State, id: number): void {
  for (const container of listUnreadContainers(state, id)) {
    // What changed before the first reading was noted nowhere.
    queueOutput(state, container, container);
    noteFirstRead(state, container);
  }
}
