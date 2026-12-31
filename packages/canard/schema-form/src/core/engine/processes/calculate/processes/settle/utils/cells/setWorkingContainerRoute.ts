import type { State } from '../../../../structures/state/types/state';
import { SHOWN_TYPE } from '../../constants/shownType';
import { journalWrite } from '../journal/journalWrite';
import { touchChildren } from '../queue/touchChildren';
import { markChanged } from './markChanged';

/**
 * Record a change of a container's working route and let the next layout step admit the children of the new one.
 * @param state - The working state and its rollback journal; the position cells that pass the container are marked for a rebind.
 * @param id - The container whose source is being installed.
 * @param kind - Its new working route.
 */
export function setWorkingContainerRoute(
  state: State,
  id: number,
  kind: number,
): void {
  journalWrite(state, 'kind', id);
  state.kind[id] = kind;
  for (const cell of state.watch[state.slot[id]]?.get(SHOWN_TYPE) ?? [])
    state.rebinds.add(cell);
  markChanged(state, id);
  touchChildren(state, id);
}
