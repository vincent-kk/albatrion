import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { FormerOutput } from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { trimsOutput } from '../../../../structures/state/utils/readings/trimsOutput';
import { readEnd } from '../../utils/outputs/readEnd';
import { readEndBefore } from '../../utils/outputs/readEndBefore';

/**
 * List the items whose output appears or disappears because an array trims another number of empty positions at its end.
 * Such an item did not change itself, but it publishes its place in the array's output.
 * @param state - The mounted state at commit; the array still has its former output. Sets its `twinEnd`.
 * @param id - A container whose output changed.
 * @param output - Its new output.
 * @param former - What its twin held before the input.
 * @param notify - The occurrences to publish; gains the items.
 */
export function listTrimmedItems(
  state: State,
  id: number,
  output: unknown,
  former: FormerOutput,
  notify: number[],
): void {
  if (state.kind[id] !== ARRAY) return;
  const { twinEnd } = state;
  if (!trimsOutput(state, id)) {
    twinEnd[id] = undefined;
    return;
  }
  const before = readEndBefore(state, id, former);
  const after = readEnd(state, id, output);
  twinEnd[id] = after;
  const items = state.items[id]!;
  const end = Math.min(Math.max(before, after), items.length);
  for (let index = Math.min(before, after); index < end; index++)
    notify.push(items[index]);
}
