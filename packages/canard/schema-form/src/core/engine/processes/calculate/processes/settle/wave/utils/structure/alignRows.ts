import { CELL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { activate } from '../../../utils/instances/activate';
import { instantiateItem } from '../../../utils/instances/instantiateItem';
import { trimItems } from '../../../utils/instances/trimItems';
import { journalCall } from '../../../utils/journal/journalCall';
import { notifyItems } from '../../../utils/positions/notifyItems';
import { copyOccurrence } from '../../../utils/snapshot/copyOccurrence';
import { readCell } from '../publish/readCell';
import { readReach } from './relive/readReach';

/**
 * Give a list one row for every position its value has or the conditions of this step could read. A row past the value
 * lives until the next step, so its rules observe the form once more although the list lost its value.
 * @param state - The state in the layout step; journals the rows, queues the new ones and notes a list with such rows.
 * @param array - The list.
 * @param on - Whether the list shows after this step. One that leaves keeps the rows of its value alone.
 */
export function alignRows(state: State, array: number, on: boolean): void {
  const reach = on ? readReach(state, array) : 0;
  const end = Math.max(state.members[array], reach);
  const list = state.items[array]!;
  const start = list.length;
  if (start === end) return trimItems(state, array, list, end);
  const ended = list.slice(end);
  journalCall(state, () => {
    list.length = Math.min(start, end);
    for (const row of ended) list.push(row);
  });
  while (list.length < end) list.push(addRow(state, array, list.length));
  trimItems(state, array, list, end);
  notifyItems(state, array, Math.min(start, end), Math.max(start, end));
}
/** Make a row without a value. Its conditions read the snapshot of this step, which gets the row as well. */
function addRow(state: State, array: number, position: number): number {
  const map = instantiateItem(state, array, position);
  const graph = state.template[map[0]];
  for (let local = 0; local < graph.count; local++) {
    copyOccurrence(state, map[local]);
    if (graph.kind[local] === CELL)
      state.snapshot.solved[map[local]] = readCell(state.snapshot, map[local]);
  }
  activate(state, graph, map);
  state.work.layoutQueue.add(map[0]);
  return map[0];
}
