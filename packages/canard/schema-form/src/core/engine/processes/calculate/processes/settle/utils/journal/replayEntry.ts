import { WRITE } from '../../constants/journalKinds';
import type { Form } from '../../../../structures/state/types/form';
import { undoEntry } from './undoEntry';

/**
 * Read journal entry `i` back and undo it: a write entry restores its earlier value through `undoEntry`, any other
 * entry calls its function.
 * @param form - The form; the entry's column, or what its function restores, changes. The entry is not removed.
 * @param index - An index below the journal's length.
 */
export function replayEntry(form: Form, index: number): void {
  const at = form.journalAt[index];
  if (form.journalKind[index] === WRITE) undoEntry(form, form.journalColumn[index], at, form.journalBefore[index]);
  else form.journalUndo[at]();
}
