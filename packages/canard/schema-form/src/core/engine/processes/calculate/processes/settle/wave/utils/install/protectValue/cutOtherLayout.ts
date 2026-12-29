import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import type { Standing } from '../../../types/standing';
import { isCut } from './isCut';
import { noteCut } from './noteCut';

/**
 * Note the object layout of an address that shows another type, where what stood there does not go on. All its fields are
 * hidden.
 * @param state - The state before the value is stored; `cut` gains the layout.
 * @param id - A live field that is no object.
 * @param value - The proposal for the field.
 * @param standing - What the writes above the field left of what stood there.
 * @param kept - The proposal combined with what is protected.
 */
export function cutOtherLayout(
  state: State,
  id: number,
  value: unknown,
  standing: Standing,
  kept: unknown,
): void {
  const map = state.instanceMap[id];
  const local = state.selectionAt[id]?.twins.find(
    (twin) => state.kind[map[twin]] === OBJECT,
  );
  if (local === undefined || !isCut(state, id, value, standing)) return;
  noteCut(state, map[local], kept, standing.connection);
}
