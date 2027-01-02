import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { divideRows } from '../../../utils/install/divideRows';
import { keepContents } from '../../../utils/install/keepContents';
import { releaseKey } from '../../../utils/install/releaseKey';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueRules } from '../../../utils/queue/enqueueRules';
import { forgetObservation } from '../../../utils/queue/forgetObservation';
import { closeNames } from './closeNames';
import { closeRows } from './settleFlips/closeRows';
import { mapLeft } from './settleFlips/mapLeft';
import { resumeRules } from './settleFlips/resumeRules';

/**
 * Tell fields that appear from fields that only changed their type, by address. A field that appears has yet to take a
 * value. One whose address stays live under another type continues: it reads the same source under the new type, takes
 * no default and keeps what its rules observed. So does one whose row moved into another template, with what they observed at
 * its place before (`SettlementWork.carriedMemories`). A field that left forgets its observation and its protection.
 * @param state - The state after every reached field followed its conditions; gains `enteringFields`.
 * @param flips - The fields whose liveness changed in this layout step, a parent before its children.
 */
export function settleFlips(state: State, flips: readonly number[]): void {
  const left = mapLeft(state, flips);
  for (const id of flips) {
    if (!state.live[id]) continue;
    const slot = state.slot[id];
    const former = left.get(slot);
    left.delete(slot);
    enqueueRules(state, id);
    releaseKey(state, id);
    // Only an address of several types has a list beside this field.
    if (state.selectionAt[id] && state.kind[id] !== ARRAY)
      divideRows(state, id);
    const memory = state.work.carriedMemories.get(slot);
    if (memory) {
      state.work.carriedMemories.delete(slot);
      resumeRules(state, id, memory);
    }
    const isContinuing =
      memory !== undefined ||
      (former !== undefined && !state.work.enteringFields.has(former));
    // Only an address with a selection can have shown a value of another kind before.
    if (state.selectionAt[id]) {
      // A field that appears closes them with the value it takes (`grantField`).
      if (isContinuing && state.kind[id] !== OBJECT) closeNames(state, id);
      if (state.kind[id] !== ARRAY) closeRows(state, id);
    }
    if (!isContinuing) state.work.enteringFields.add(id);
    else continueField(state, id);
  }
  for (const slot of left.keys()) {
    forgetObservation(state, slot);
    if (state.heldAt[slot] !== state.operation) continue;
    journalWrite(state, 'heldAt', slot);
    state.heldAt[slot] = -1;
  }
}
/** Let a field that changed its type go on with the source it has, in the form the new type reads it. */
function continueField(state: State, id: number): void {
  if (state.kind[id] !== LEAF) return keepContents(state, id);
  const source = state.stored[state.slot[id]];
  setLeaf(state, id, state.readAccepted[id](state, id, source));
}
