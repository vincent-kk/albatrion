import type { State } from '../../../../structures/state/types/state';

/**
 * Replay one array-write journal entry; an undone verification returns its occurrence to the carried work list
 * (MODEL 228).
 * @param state - The state; `pending` receives the occurrence when the column is `verifiedAt`.
 * @param column - The per-occurrence or per-slot column that was written.
 * @param at - The index written in `column`.
 * @param value - The earlier value to restore.
 */
export function undoEntry(
  state: State,
  column: unknown[],
  at: number,
  value: unknown,
) {
  column[at] = value;
  if (column === state.verifiedAt) state.pending.push(at);
}
