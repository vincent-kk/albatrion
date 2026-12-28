import type { State } from '../../../../../../structures/state/types/state';
import { trimsOutput } from '../../../../../../structures/state/utils/readings/trimsOutput';
import { readEnd } from '../../../../utils/outputs/readEnd';
import { readEndBefore } from '../../../../utils/outputs/readEndBefore';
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
  if (!trimsOutput(state, list)) return;
  publishUnseen(state, list, read);
  const { ends } = state.injections!;
  const seen = ends.get(list);
  // The commit alone edits its copy, so that still holds what the list showed before the input.
  const before =
    seen?.before ??
    readEndBefore(state, list, {
      twin: state.twin[list],
      places: undefined,
      end: undefined,
    });
  const last = readEnd(state, list, state.solved[list]);
  ends.set(list, { before, last });
  const former = seen?.last ?? before;
  const items = state.items[list]!;
  const end = Math.min(Math.max(former, last), items.length);
  for (let index = Math.min(former, last); index < end; index++)
    queueHandlersBelow(state, items[index]);
}
