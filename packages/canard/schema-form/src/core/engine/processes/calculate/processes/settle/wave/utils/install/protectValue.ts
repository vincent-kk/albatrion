import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { CONNECTED } from '../../constants/connection';
import type { Standing } from '../../types/standing';
import { joinHeld } from './joinHeld';
import { cutOtherLayout } from './protectValue/cutOtherLayout';
import { protectList } from './protectValue/protectList';
import { protectRecord } from './protectValue/protectRecord';

/** A value at an address whose surroundings no write of the wave replaced. */
const UNBROKEN: Standing = { connection: CONNECTED };

/**
 * Combine a value a rule proposes with the values that are protected at and below its address. A protected field keeps
 * its value, and where it is an object that a leaf shows whole, a rule can add names to it (`joinHeld`); a protected array also
 * keeps its length and a protected object the undeclared keys it brought. On the way every container that does not go on with
 * what stood there is noted in `cut` if it has a place that does not show: what the place kept ends with it, once the step to
 * come has given the fields that appear theirs.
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
  const slot = state.slot[id];
  const isList = state.kind[id] === ARRAY && state.items[id];
  const kept = isList
    ? protectList(state, id, value, standing, protectValue)
    : state.heldAt[slot] === state.operation
      ? state.stored[slot] && joinHeld(state.stored[slot], value)
      : value;
  if (state.selectionAt[id]) cutOtherLayout(state, id, value, standing, kept);
  return kept;
}
