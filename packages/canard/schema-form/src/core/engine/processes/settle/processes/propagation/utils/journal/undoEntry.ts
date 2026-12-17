import type { Form } from '../../../../structures/state/types/form';

/**
 * Replay one array-write journal entry; an undone verification returns its occurrence to the carried work list
 * (MODEL 228).
 * @param form - The form; `pending` receives the occurrence when the column is `verifiedAt`.
 * @param column - The per-occurrence or per-slot column that was written.
 * @param at - The index written in `column`.
 * @param value - The earlier value to restore.
 */
export function undoEntry(
  form: Form,
  column: unknown[],
  at: number,
  value: unknown,
) {
  column[at] = value;
  if (column === form.verifiedAt) form.pending.push(at);
}
