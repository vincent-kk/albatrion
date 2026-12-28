import {
  OBJECT,
  VIRTUAL,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import type { Connection } from '../../../constants/connection';
import type { Proposal } from '../../../types/proposal';
import { goesOn } from './goesOn';

/**
 * List the fields of the object layout of an address that shows another type, unless what a rule gives there goes on with
 * the object the address holds. A protected value needs no exception: it is no object, and ends them when its type turns.
 * @param state - The state before the value is stored; `severed` gains the fields.
 * @param id - A live field that is no object.
 * @param value - The proposal for the field.
 * @param fresh - The objects of the proposal that replace nothing.
 * @param connection - How the container around the field relates to what stood there.
 */
export function severOtherLayout(
  state: State,
  id: number,
  value: unknown,
  fresh: Proposal['fresh'] | undefined,
  connection: Connection,
): void {
  const map = state.instanceMap[id];
  const local = state.selectionAt[id]?.twins.find(
    (twin) => state.kind[map[twin]] === OBJECT,
  );
  if (local === undefined || goesOn(state, id, value, fresh, connection))
    return;
  const twin = map[local];
  const below = state.contentMap[twin];
  for (const [first] of state.contentTemplate[twin].childByKey[
    state.contentLocal[twin]
  ]!.values())
    if (state.kind[below[first]] !== VIRTUAL)
      state.work.severed.add(below[first]);
}
