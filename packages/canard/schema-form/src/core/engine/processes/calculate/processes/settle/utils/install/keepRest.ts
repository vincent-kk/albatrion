import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../structures/state/utils/selections/findLayoutTwin';
import { keepOwnKeys } from './keepOwnKeys';
import { keepOwnRows } from './keepOwnRows';
import { setObjectSource } from './setObjectSource';
import { takesProposal } from './takesProposal';

/**
 * Leave an address only the part of an object or a list from a rule that no field had as the wave started, while a field of another
 * kind shows there. The fields received their parts with the write (`installAlternateLayouts`).
 * @param state - The state after the write; journals the source.
 * @param id - The live occurrence that the rule wrote to.
 * @param value - What the rule gave.
 */
export function keepRest(state: State, id: number, value: unknown): void {
  const kind = isArray(value) ? ARRAY : isPlainObject(value) ? OBJECT : -1;
  if (kind < 0 || kind === state.kind[id]) return;
  const container = findLayoutTwin(state, id, kind);
  if (container < 0) return;
  if (kind === ARRAY)
    keepOwnRows(state, container, (row) => state.ownRows[state.slot[row]]);
  else
    setObjectSource(
      state,
      container,
      keepOwnKeys(state, container, value, takesProposal),
    );
}
