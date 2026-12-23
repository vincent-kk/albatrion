import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';
import { touchChildren } from '../queue/touchChildren';
import { markChanged } from './markChanged';

/**
 * Record a change of a container's working route and let the next layout step admit the children of the new one.
 * @param state - The working state and its rollback journal.
 * @param id - The container whose source is being installed.
 * @param kind - Its new working route.
 */
export function setWorkingContainerRoute(
  state: State,
  id: number,
  kind: number,
): void {
  journalWrite(state, state.kind, id, state.kind[id]);
  state.kind[id] = kind;
  markChanged(state, id);
  touchChildren(state, id);
}
