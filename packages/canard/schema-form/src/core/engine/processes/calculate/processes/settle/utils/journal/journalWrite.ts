import { WRITE } from '../../constants/journalKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * Append a write entry to the journal: `column[at]` is about to change, and a rollback puts `before` back.
 * @param state - The state; one entry is appended to its journal columns.
 * @param column - A persistent column of `state` about to be written at `at`.
 * @param at - The index about to be written.
 * @param before - The value `column[at]` holds now.
 */
export function journalWrite<T>(state: Pick<State, 'journalKind' | 'journalColumn' | 'journalAt' | 'journalBefore'>, column: T[], at: number, before: T): void {
  state.journalKind.push(WRITE);
  state.journalColumn.push(column);
  state.journalAt.push(at);
  state.journalBefore.push(before);
}
