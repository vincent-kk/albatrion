import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { ParkedValue } from '../../../../../structures/state/types/parkedValue';
import type { State } from '../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { listFields } from '../../../utils/install/listFields';
import { storeHidden } from '../../../utils/install/storeHidden';
import { divideKept } from './divideKept';

/**
 * Let a field that stays hidden keep what a rule gave its address, and nothing of what it kept before. What was written at
 * single names below an object that a write made on its way follows, name by name.
 * @param state - The state after the grants of a layout step, while the values of the rule are still parked; journals the
 *   sources.
 * @param id - An occurrence at the address, which no live field has.
 * @param written - What the rule gave the address; undefined for nothing.
 */
export function keepPortion(
  state: State,
  id: number,
  written: ParkedValue | undefined,
): void {
  const { parkedValues } = state.work;
  storeHidden(state, id, written?.value);
  if (!written) return;
  divideKept(state, id);
  if (!written.isPartial) return;
  const object = findLayoutTwin(state, id, OBJECT);
  if (object < 0) return;
  for (const field of listFields(state, object))
    if (parkedValues.has(state.slot[field]))
      keepPortion(state, field, parkedValues.get(state.slot[field]));
}
