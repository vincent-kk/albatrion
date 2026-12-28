import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { CONNECTED } from '../../constants/connection';
import type { Standing } from '../../types/standing';
import { protectList } from './protectValue/protectList';
import { protectRecord } from './protectValue/protectRecord';
import { severOtherLayout } from './protectValue/severOtherLayout';

/** A value at an address whose surroundings no write of the wave replaced. */
const UNBROKEN: Standing = { connection: CONNECTED };

/**
 * Combine a value a rule proposes with the values that are protected at and below its address. A protected field keeps
 * its value; a protected array also keeps its length and a protected object the undeclared keys it brought. On the way the
 * hidden fields of every container that does not go on with what stood there are listed in `severed`: what they kept ends
 * with it, once the step to come has given the fields that appear theirs.
 * @param state - The state in the reaction phase; reads `heldAt`.
 * @param id - A live field.
 * @param value - The proposal for the field.
 * @param standing - What the writes above the field left of what stood there.
 * @returns The value to install, the proposal itself when nothing below is protected.
 */
export function protectValue(
  state: State,
  id: number,
  value: unknown,
  standing: Standing = UNBROKEN,
): unknown {
  if (!state.live[id]) return value;
  if (state.kind[id] === OBJECT)
    return protectRecord(state, id, value, standing, protectValue);
  if (state.selectionAt[id]) severOtherLayout(state, id, value, standing);
  if (state.kind[id] === ARRAY && state.items[id])
    return protectList(state, id, value, standing, protectValue);
  const slot = state.slot[id];
  return state.heldAt[slot] === state.operation ? state.stored[slot] : value;
}
