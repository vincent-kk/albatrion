import type { State } from '../../../../structures/state/types/state';

/**
 * Empty the journal: nothing before this point can be undone any more.
 * @param state - The state; its journal columns lose their records.
 */
export function clearJournal(state: State): void {
  state.journalColumn.length = 0;
  state.journalAt.length = 0;
  state.journalBefore.length = 0;
  state.journalUndo.length = 0;
}
