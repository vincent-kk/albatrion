import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';

/**
 * Leave the rows of a default to the next step. The form a step was decided on holds what the input brought but no
 * default, so their conditions would read nothing there.
 * @param state - The state; `layoutQueue` loses the rows.
 * @param id - A field that took its value.
 * @param waiting - Gains the rows.
 */
export function holdDefaultRows(
  state: State,
  id: number,
  waiting: number[],
): void {
  if (state.kind[id] !== ARRAY || state.markedAt[id] !== state.operation)
    return;
  for (const row of state.items[id]!)
    if (state.work.layoutQueue.delete(row)) waiting.push(row);
}
