import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../../structures/state/types/formReading';
import type { State } from '../../../../../../structures/state/types/state';
import { isReadAsContainer } from './isReadAsContainer';

/**
 * List the queued rows the form a layout was decided on had nothing of: it showed another type where their list stands,
 * or the list took its value only after the form was read.
 * @param state - The state; reads `layoutQueue` and the lists a default filled in this input.
 * @param form - The form the layout was decided on.
 * @returns The rows, whose conditions have to be decided on a later form.
 */
export function listUnreadRows(
  state: State,
  form: FormReading,
): readonly number[] {
  const unread: number[] = [];
  const read = new Map<number, boolean>();
  for (const row of state.work.layoutQueue) {
    const list = state.parent[row];
    if (list < 0 || state.kind[list] !== ARRAY) continue;
    const isRead =
      read.get(list) ??
      (state.markedAt[list] !== state.operation &&
        isReadAsContainer(form, list));
    read.set(list, isRead);
    if (!isRead) unread.push(row);
  }
  return unread;
}
