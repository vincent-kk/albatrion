import { isArray } from '@winglet/common-utils/filter';

import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { FormerOutput } from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { projectOutput } from '../../../../structures/state/utils/readings/projectOutput';
import { trimsOutput } from '../../../../structures/state/utils/readings/trimsOutput';
import { readFormerEnd } from './readFormerEnd';

/**
 * List the items whose output appears or disappears because an array trims another number of empty positions at its end.
 * Such an item did not change itself, but it publishes its place in the array's output.
 * @param state - The mounted state at commit; the array's new output is solved and not yet published.
 * @param id - A container whose output changed.
 * @param former - What its twin held before the input; the published array tells instead where there was none.
 * @param notify - The occurrences to publish; gains the items.
 */
export function listTrimmedItems(
  state: State,
  id: number,
  former: FormerOutput,
  notify: number[],
): void {
  if (state.kind[id] !== ARRAY || !trimsOutput(state, id)) return;
  const readEnd = (value: unknown): number => {
    const output = projectOutput(state, id, value);
    return isArray(output) ? output.length : 0;
  };
  const before =
    former.twin === null
      ? readEnd(state.published[id])
      : readFormerEnd(former);
  const after = readEnd(state.solved[id]);
  const items = state.items[id]!;
  const end = Math.min(Math.max(before, after), items.length);
  for (let index = Math.min(before, after); index < end; index++)
    notify.push(items[index]);
}
