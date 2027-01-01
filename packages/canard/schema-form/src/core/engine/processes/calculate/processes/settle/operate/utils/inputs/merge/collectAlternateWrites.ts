import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import type { FieldWrite } from '../../writes/runWrites';
import { collectHiddenWrites } from './collectHiddenWrites';

/**
 * Collect the portions for the fields of an object that an address holds while it shows another type.
 * @param state - The state before the operation.
 * @param id - The field that shows, with the other layouts of its address.
 * @param portion - The copied portion.
 * @param writes - Gains the writes of the names it gives to those fields.
 */
export function collectAlternateWrites(
  state: State,
  id: number,
  portion: Record<string, unknown>,
  writes: FieldWrite[],
): void {
  const map = state.instanceMap[id];
  for (const local of state.selectionAt[id]?.twins ?? [])
    for (const [key, [first]] of state.contentTemplate[map[local]].childByKey[
      state.contentLocal[map[local]]
    ] ?? [])
      if (state.kind[map[local]] === OBJECT && hasOwnProperty(portion, key))
        collectHiddenWrites(
          state,
          state.contentMap[map[local]][first],
          portion[key],
          writes,
        );
}
