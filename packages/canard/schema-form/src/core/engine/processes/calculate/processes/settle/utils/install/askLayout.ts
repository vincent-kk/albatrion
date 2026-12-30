import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { enqueue } from '../queue/enqueue';

/**
 * Let the next layout step choose the field of an address again when a write turns its value to a list or from one. No condition changes
 * with such a write, so nothing else would ask.
 * @param state - The state before the write; queues the selection.
 * @param id - A field at an address with a selection.
 * @param value - What is written.
 */
export function askLayout(state: State, id: number, value: unknown): void {
  if (!readSelection(state, id)?.byValue) return;
  if (isArray(value) === isArray(state.stored[state.slot[id]])) return;
  enqueue(state, state.instanceMap[id][state.selectionAt[id]!.occurrence]);
}
