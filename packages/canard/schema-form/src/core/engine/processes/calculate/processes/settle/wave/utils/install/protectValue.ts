import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { closesFields } from '../../../../../structures/state/utils/readings/closesFields';
import { readHeldRecord } from '../../../utils/install/readHeldRecord';
import { CONNECTED } from '../../constants/connection';
import type { Standing } from '../../types/standing';
import { findWaitingList } from '../structure/findWaitingList';
import { joinHeld } from './joinHeld';
import { cutOtherLayouts } from './protectValue/cutOtherLayouts';
import { isCut } from './protectValue/isCut';
import { noteCut } from './protectValue/noteCut';
import { protectList } from './protectValue/protectList';
import { protectRecord } from './protectValue/protectRecord';

/** A value at an address whose surroundings no write of the wave replaced. */
const UNBROKEN: Standing = { connection: CONNECTED };

/**
 * Combine a value a rule proposes with the values that are protected at and below its address. A protected field keeps
 * its value, and where it is an object that the field shows whole, a rule can add names to it (`joinHeld`); a protected array also
 * keeps its length and a protected object the undeclared keys it brought. On the way every container that does not go on with
 * what stood there is noted in `cutContainers` if it has a place that does not show, or originals that wait without a field: what the place kept ends with it, once the step to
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
  const slot = state.slot[id];
  const isHeld = state.heldAt[slot] === state.operation;
  const isObject = state.kind[id] === OBJECT;
  const hasFields = isObject || state.items[id] !== undefined;
  const waiting = isHeld ? findWaitingList(state, id) : -1;
  let kept: unknown;
  if (waiting >= 0) kept = protectList(state, waiting, value, standing, protectValue);
  // No field below a value that shows whole protects a part of it.
  else if (!hasFields || (isHeld && closesFields(state, id)))
    kept = isHeld
      ? state.stored[slot] &&
        joinHeld(readHeldRecord(state, slot) ?? state.stored[slot], value)
      : value;
  else
    kept = isObject
      ? protectRecord(state, id, value, standing, protectValue)
      : protectList(state, id, value, standing, protectValue);
  if (state.unplaced[slot] && isCut(state, id, value, standing))
    noteCut(state, id, kept, standing.connection);
  if (state.selectionAt[id])
    cutOtherLayouts(state, id, value, standing, kept);
  return kept;
}
