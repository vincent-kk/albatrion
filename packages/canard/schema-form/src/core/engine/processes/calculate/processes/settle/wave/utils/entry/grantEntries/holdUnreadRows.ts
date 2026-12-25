import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../../structures/state/types/formReading';
import type { State } from '../../../../../../structures/state/types/state';
import { isReadAsContainer } from '../firstReading/isReadAsContainer';

/**
 * Leave the rows of a list to the next step when the form a step was decided on could not read the list: it showed
 * another type there, so there was no row to decide on. The queue brings that step.
 * @param state - The state; `layoutQueue` loses the rows.
 * @param form - The form the step was decided on.
 * @param waiting - Gains the rows.
 */
export function holdUnreadRows(
  state: State,
  form: FormReading,
  waiting: number[],
): void {
  const read = new Map<number, boolean>();
  for (const row of state.work.layoutQueue) {
    const list = state.parent[row];
    if (list < 0 || state.kind[list] !== ARRAY) continue;
    const isRead = read.get(list) ?? isReadAsContainer(form, list);
    read.set(list, isRead);
    if (isRead) continue;
    state.work.layoutQueue.delete(row);
    waiting.push(row);
  }
}
