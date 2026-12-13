import { WRITE } from '../../constants/journalKinds';
import type { Form } from '../../types/form';
import { undoEntry } from './undoEntry';

/**
 * Read journal entry `i` back and undo it: a write entry restores its earlier value through `undoEntry`, any other
 * entry calls its function.
 * @param form - The form; the entry's column, or what its function restores, changes. The entry is not removed.
 * @param i - An index below the journal's length.
 */
export function replayEntry(form: Form, i: number): void {
  const at = form.journalAt[i];
  if (form.journalKind[i] === WRITE) undoEntry(form, form.journalColumn[i], at, form.journalBefore[i]);
  else form.journalUndo[at]();
}
