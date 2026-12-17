import { WRITE } from '../../constants/journalKinds';
import type { Form } from '../../../../structures/state/types/form';

/**
 * Append a write entry to the journal: `column[at]` is about to change, and a rollback puts `before` back.
 * @param form - The form; one entry is appended to its journal columns.
 * @param column - A persistent column of `form` about to be written at `at`.
 * @param at - The index about to be written.
 * @param before - The value `column[at]` holds now.
 */
export function journalWrite<T>(form: Form, column: T[], at: number, before: T): void {
  form.journalKind.push(WRITE);
  form.journalColumn.push(column);
  form.journalAt.push(at);
  form.journalBefore.push(before);
}
