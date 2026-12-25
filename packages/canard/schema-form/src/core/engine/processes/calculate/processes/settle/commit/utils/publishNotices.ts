import { FLAG } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Publish each listed field's solved value and notify the computing-part observations.
 * @param state - The mounted state at commit.
 * @param notify - The occurrences to publish, in publication order.
 */
export function publishNotices(state: State, notify: readonly number[]) {
  for (let notifyIndex = 0; notifyIndex < notify.length; notifyIndex++) {
    const id = notify[notifyIndex];
    const flag = state.kind[id] === FLAG;
    if (!flag) {
      journalWrite(state, 'published', id);
      state.published[id] = state.solved[id];
    }
    const list =
      state.listeners[
        flag ? state.instanceMap[id][state.template[id].owner[state.local[id]]] : id
      ];
    if (list) for (let listIndex = 0; listIndex < list.length; listIndex++) list[listIndex]();
  }
}
