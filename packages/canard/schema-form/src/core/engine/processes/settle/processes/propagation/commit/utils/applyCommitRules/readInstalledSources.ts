import type { Form } from '../../../../../structures/state/types/form';

/**
 * Read `S₀ ⊕ w` for every slot whose stored source changed after the caller's install (MODEL 355, commit rule 1: an
 * instance inactive in `x₀` and at commit that is in `L` gets its source back from `S₀ ⊕ w`): the earliest journaled
 * earlier value of each slot past `form.installMark`.
 * @param form - The mounted form at commit. Reads the journal columns, `installMark` and the `stored` column's identity.
 * @returns A new map from slot to its source as installed.
 */
export function readInstalledSources(form: Form): Map<number, unknown> {
  const first = new Map<number, unknown>();
  const columns = form.journalColumn;
  const at = form.journalAt;
  for (let columnIndex = form.installMark; columnIndex < columns.length; columnIndex++)
    if (columns[columnIndex] === form.stored && !first.has(at[columnIndex])) first.set(at[columnIndex], form.journalBefore[columnIndex]);
  return first;
}
