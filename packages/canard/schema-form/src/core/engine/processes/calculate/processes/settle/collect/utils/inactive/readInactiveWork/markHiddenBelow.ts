import type { State } from '../../../../../../structures/state/types/state';
import { markHidden } from './markHidden';
import type { InactiveWork } from './markPath';

/**
 * Mark the children of an address that do not show, those of its other types included.
 * @param state - The committed core.
 * @param id - A live container, or a live field whose address can hold one.
 * @param work - Gains the hidden children.
 */
export function markHiddenBelow(state: State, id: number, work: InactiveWork): void {
  const { live, items, contentTemplate, contentLocal, contentMap } = state;
  const map = state.instanceMap[id];
  for (const local of state.selectionAt[id]?.twins ?? [state.local[id]]) {
    const twin = map[local];
    if (items[twin]) for (const row of items[twin]) if (!live[row]) markHidden(state, row, work);
    const below = contentMap[twin];
    for (const child of contentTemplate[twin].children[contentLocal[twin]])
      if (!live[below[child]]) markHidden(state, below[child], work);
  }
}
