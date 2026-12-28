import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { joinHeld } from './joinHeld';
import { protectList } from './protectValue/protectList';
import { protectRecord } from './protectValue/protectRecord';

/**
 * Combine a value a rule proposes with the values that are protected at and below its address. A protected field keeps
 * its value; a protected array also keeps its length and a protected object the undeclared keys it brought.
 * @param state - The state in the reaction phase; reads `heldAt`.
 * @param id - A live field.
 * @param value - The proposal for the field.
 * @returns The value to install, the proposal itself when nothing below is protected.
 */
export function protectValue(
  state: State,
  id: number,
  value: unknown,
): unknown {
  if (!state.live[id]) return value;
  if (state.kind[id] === ARRAY && state.items[id])
    return protectList(state, id, value, protectValue);
  if (state.kind[id] === OBJECT)
    return protectRecord(state, id, value, protectValue);
  const slot = state.slot[id];
  if (state.heldAt[slot] !== state.operation) return value;
  // What a rule added inside the value in an earlier wave is not protected.
  return joinHeld(
    state.work.heldRecords.get(slot) ?? state.stored[slot],
    value,
  );
}
