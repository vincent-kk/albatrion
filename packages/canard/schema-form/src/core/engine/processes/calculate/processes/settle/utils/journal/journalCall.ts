import type { Form } from '../../../../structures/state/types/form';

/**
 * Append an entry that restores by calling a function: its column is `journalUndo` and its index is the function's
 * place there.
 * @param form - The form; one entry is appended to its journal columns and `undo` to `journalUndo`.
 * @param kind - `UNDO`, `SOURCE` or `ASIDE` (constants/journalKinds): which checkpoint replays it.
 * @param undo - Restores what the change about to be made alters; it journals nothing.
 */
export function journalCall(form: Form, kind: number, undo: () => void): void {
  form.journalKind.push(kind);
  form.journalColumn.push(form.journalUndo);
  form.journalAt.push(form.journalUndo.length);
  form.journalBefore.push(undefined);
  form.journalUndo.push(undo);
}
