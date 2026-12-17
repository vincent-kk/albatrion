import type { State } from '../../../../structures/state/types/state';
import { markChanged } from './markChanged';
import { journalWrite } from '../journal/journalWrite';

/**
 * Record a change of a branch's working route so the next Solve sees its admissions (MODEL 84, 110).
 * @param state - The working state and its rollback journal.
 * @param id - The branch whose source is being installed.
 * @param kind - Its new working route.
 */
export function setWorkingContainerRoute(state: State, id: number, kind: number): void {
  journalWrite(state, state.kind, id, state.kind[id]);
  state.kind[id] = kind;
  markChanged(state, id);
}
