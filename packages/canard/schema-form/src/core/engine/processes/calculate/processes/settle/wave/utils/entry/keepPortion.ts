import {
  ARRAY,
  OBJECT,
  VIRTUAL,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { findSourceLayout } from '../../../../../structures/state/utils/selections/findSourceLayout';
import { divideRecord } from '../../../utils/install/divideRecord';
import { holdOwnRow } from '../../../utils/install/holdOwnRow';
import { storeHidden } from '../../../utils/install/storeHidden';
import { readDecided } from './readDecided';

/**
 * Let a field that stays hidden keep what a rule gave its address, and nothing of what it kept before. What was written at
 * single names below an object that a write made on its way follows, name by name.
 * @param state - The state after the grants of a layout step, while the values of the rule are still parked; journals the
 *   sources.
 * @param id - An occurrence at the address, which no live field has.
 */
export function keepPortion(state: State, id: number): void {
  const { parked } = state.work;
  const written = parked.get(state.slot[id]);
  storeHidden(state, id, written?.value);
  if (!written) return;
  divideKept(state, id, readDecided(state.snapshot));
  if (!written.isPartial) return;
  const map = state.contentMap[id];
  for (const [first] of state.contentTemplate[id].childByKey[
    state.contentLocal[id]
  ]!.values())
    if (parked.has(state.slot[map[first]])) keepPortion(state, map[first]);
}
/**
 * Divide a kept value by the declarations that applied as the wave started: the others left their names to the object and
 * their rows to the list.
 */
function divideKept(state: State, at: number, read: ReadDecision): void {
  const id = findSourceLayout(state, at);
  const map = state.contentMap[id];
  if (state.kind[id] === ARRAY)
    for (const row of state.items[id]!.slice(0, state.members[id])) {
      state.work.rows.delete(row);
      holdOwnRow(state, row, read);
      divideKept(state, row, read);
    }
  if (state.kind[id] !== OBJECT) return;
  divideRecord(state, id, (_, child) => isReservedName(state, child, read));
  for (const [first] of state.contentTemplate[id].childByKey[
    state.contentLocal[id]
  ]!.values())
    if (state.kind[map[first]] !== VIRTUAL) divideKept(state, map[first], read);
}
