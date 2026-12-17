import type { Form } from '../../../../structures/state/types/form';

/**
 * Cut the journal back to its first `length` entries.
 * @param form - The form; its journal columns are truncated.
 * @param length - The entry count kept; at most the journal's length.
 * @param undoLength - The count of functions those entries hold in `journalUndo`.
 */
export function truncateJournal(form: Form, length: number, undoLength: number): void {
  if (form.journalKind.length !== length) form.journalKind.length = length;
  if (form.journalColumn.length !== length) form.journalColumn.length = length;
  if (form.journalAt.length !== length) form.journalAt.length = length;
  if (form.journalBefore.length !== length) form.journalBefore.length = length;
  if (form.journalUndo.length !== undoLength) form.journalUndo.length = undoLength;
}
