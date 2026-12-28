import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { CONNECTED, type Connection } from '../../constants/connection';
import type { Proposal } from '../../types/proposal';
import { protectList } from './protectValue/protectList';
import { protectRecord } from './protectValue/protectRecord';
import { severOtherLayout } from './protectValue/severOtherLayout';

/**
 * Combine a value a rule proposes with the values that are protected at and below its address. A protected field keeps
 * its value; a protected array also keeps its length and a protected object the undeclared keys it brought. On the way the
 * hidden fields of every container that does not go on with what stood there are listed in `severed`: what they kept ends
 * with it, once the step to come has given the fields that appear theirs.
 * @param state - The state in the reaction phase; reads `heldAt`.
 * @param id - A live field.
 * @param value - The proposal for the field.
 * @param fresh - The objects of the proposal that replace nothing (`Proposal.fresh`).
 * @param connection - How the container around the field relates to what stood there.
 * @returns The value to install, the proposal itself when nothing below is protected.
 */
export function protectValue(
  state: State,
  id: number,
  value: unknown,
  fresh?: Proposal['fresh'],
  connection: Connection = CONNECTED,
): unknown {
  if (!state.live[id]) return value;
  if (state.kind[id] === OBJECT)
    return protectRecord(state, id, value, fresh, connection, protectValue);
  if (state.selectionAt[id])
    severOtherLayout(state, id, value, fresh, connection);
  if (state.kind[id] === ARRAY && state.items[id])
    return protectList(state, id, value, fresh, connection, protectValue);
  const slot = state.slot[id];
  return state.heldAt[slot] === state.operation ? state.stored[slot] : value;
}
