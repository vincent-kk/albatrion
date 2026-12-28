import type { State } from '../../../../../../structures/state/types/state';
import { trimsOutput } from '../../../../../../structures/state/utils/readings/trimsOutput';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import { readEnd } from '../../../../utils/outputs/readEnd';
import { readShownEnd } from '../../../../utils/outputs/readShownEnd';
import { publishUnseen } from '../publishUnseen';

/**
 * Queue the handler of each row that the end of a list shows or hides since it last looked. The value of such a row can be the
 * one it was. The row is empty, so what lies in it shows no value either way and its handlers have nothing new to see.
 * @param state - The state at the start of a wave; publishes the list and notes its end.
 * @param list - A list in which something changed and that can hide a handler.
 * @param read - Which containers a rule reads, shared by the calls of one wave.
 */
export function observeEnd(
  state: State,
  list: number,
  read: Map<number, boolean>,
): void {
  const { ends } = state.injections!;
  const isTrimmed = trimsOutput(state, list);
  // Every row shows, as it did.
  if (!isTrimmed && !ends.has(list)) return;
  const before = ends.get(list) ?? readShownEnd(state, list);
  publishUnseen(state, list, read);
  const after = isTrimmed ? readEnd(state, list, state.solved[list]) : Infinity;
  ends.set(list, after);
  const items = state.items[list]!;
  const last = Math.min(Math.max(before, after), items.length);
  for (let index = Math.min(before, after); index < last; index++) {
    const row = resolveLiveItem(state, items[index]);
    if (state.template[row].injectionRules?.has(state.local[row]))
      state.work.handlerQueue.add(row);
  }
}
