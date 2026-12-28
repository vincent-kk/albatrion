import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { listFields } from '../../../../utils/install/listFields';
import type { Standing } from '../../../types/standing';
import { isCut } from './isCut';

/**
 * List the fields of the object layout of an address that shows another type, where what stood there ends.
 * @param state - The state before the value is stored; `severed` gains the fields.
 * @param id - A live field that is no object.
 * @param value - The proposal for the field.
 * @param standing - What the writes above the field left of what stood there.
 */
export function severOtherLayout(
  state: State,
  id: number,
  value: unknown,
  standing: Standing,
): void {
  const map = state.instanceMap[id];
  const local = state.selectionAt[id]?.twins.find(
    (twin) => state.kind[map[twin]] === OBJECT,
  );
  if (local === undefined || !isCut(state, id, value, standing)) return;
  for (const field of listFields(state, id, local))
    state.work.severed.add(field);
}
