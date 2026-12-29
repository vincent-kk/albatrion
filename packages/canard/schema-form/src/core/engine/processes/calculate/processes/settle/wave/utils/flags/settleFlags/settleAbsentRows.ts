import type { State } from '../../../../../../structures/state/types/state';
import { markChanged } from '../../../../utils/cells/markChanged';
import { journalWrite } from '../../../../utils/journal/journalWrite';
import { renewDecision } from '../../decision/renewDecision';

/**
 * Select what a list shows of the rows that are not there, on the settled values.
 * @param state - The settled state; journals the facts.
 * @param id - The occurrence that holds them; that of a hidden list does not run.
 */
export function settleAbsentRows(state: State, id: number): void {
  const list = state.template[id].owner[state.local[id]];
  if (!state.live[state.instanceMap[id][list]]) return;
  const rows = renewDecision(state, id);
  if (rows === undefined || rows === state.solved[id]) return;
  journalWrite(state, 'solved', id);
  state.solved[id] = rows;
  markChanged(state, id);
}
