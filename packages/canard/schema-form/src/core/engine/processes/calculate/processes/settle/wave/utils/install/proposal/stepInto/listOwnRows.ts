import { isArray } from '@winglet/common-utils/filter';

import { ARRAY } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../../../structures/state/utils/selections/findLayoutTwin';

/**
 * Take what a container shows itself where a write edits it as a whole. What a hidden row keeps is its field's, so a list that does not
 * show brings only its own rows along.
 * @param state - The form as the wave found it; read only.
 * @param id - The field that keeps the container.
 * @param kept - The container (`readKept`).
 * @returns The same container, or a new list of the rows that a hidden list shows itself.
 */
export function listOwnRows(state: State, id: number, kept: unknown): unknown {
  if (state.live[id] || !isArray(kept)) return kept;
  const list = findLayoutTwin(state, id, ARRAY);
  return list < 0
    ? kept
    : state.items[list]!.slice(0, state.members[list]).map(
        (row) => state.ownRows[state.slot[row]],
      );
}
