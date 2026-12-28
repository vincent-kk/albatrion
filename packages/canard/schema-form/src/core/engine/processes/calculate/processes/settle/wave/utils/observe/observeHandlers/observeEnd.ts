import type { State } from '../../../../../../structures/state/types/state';
import { trimsOutput } from '../../../../../../structures/state/utils/readings/trimsOutput';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import { readEnd } from '../../../../utils/outputs/readEnd';
import { readShownEnd } from '../../../../utils/outputs/readShownEnd';
import { publishUnseen } from '../publishUnseen';
import { queueHandlersBelow } from './observeEnd/queueHandlersBelow';

/**
 * Queue the handlers in the rows that the end of a list shows or hides since they last looked. The values in such a row can
 * be the ones they were.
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
  const seen =
    ends.get(list) ?? (isTrimmed ? readShownEnd(state, list) : undefined);
  // Every row shows, as it did.
  if (!seen) return;
  publishUnseen(state, list, read);
  const last = isTrimmed ? readEnd(state, list, state.solved[list]) : Infinity;
  ends.set(list, { before: seen.before, last });
  const items = state.items[list]!;
  const end = Math.min(Math.max(seen.last, last), items.length);
  for (let index = Math.min(seen.last, last); index < end; index++)
    queueHandlersBelow(state, resolveLiveItem(state, items[index]));
}
