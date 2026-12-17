import type { State } from '../../../../../structures/state/types/state';

/**
 * Read `S₀ ⊕ w` for every slot whose stored source changed after the caller's install (MODEL 355, commit rule 1: an
 * instance inactive in `x₀` and at commit that is in `L` gets its source back from `S₀ ⊕ w`): the earliest journaled
 * earlier value of each slot past `state.installMark`.
 * @param state - The mounted state at commit. Reads the journal columns, `installMark` and the `stored` column's identity.
 * @returns A new map from slot to its source as installed.
 */
export function readInstalledSources(state: State): Map<number, unknown> {
  const first = new Map<number, unknown>();
  const columns = state.journalColumn;
  const at = state.journalAt;
  for (let columnIndex = state.installMark; columnIndex < columns.length; columnIndex++)
    if (columns[columnIndex] === state.stored && !first.has(at[columnIndex])) first.set(at[columnIndex], state.journalBefore[columnIndex]);
  return first;
}
