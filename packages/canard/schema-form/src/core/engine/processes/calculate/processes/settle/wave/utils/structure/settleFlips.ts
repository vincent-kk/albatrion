import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../structures/state/utils/readings/excludesContainer';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { clearContents } from '../../../utils/install/clearContents';
import { divideRecord } from '../../../utils/install/divideRecord';
import { releaseKey } from '../../../utils/install/releaseKey';
import { touchTwinReaders } from '../../../utils/install/touchTwinReaders';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueAddressReaders } from '../../../utils/queue/enqueueAddressReaders';
import { enqueueRules } from '../../../utils/queue/enqueueRules';
import { forgetObservation } from '../../../utils/queue/forgetObservation';

/**
 * Tell fields that appear from fields that only changed their type, by address. A field that appears has yet to take a
 * value. One whose address stays live under another type continues: it reads the same source under the new type, takes
 * no default and keeps what its rules observed. A field that left forgets its observation and its protection.
 * @param state - The state after every reached field followed its conditions; gains `entering`.
 * @param flips - The fields whose liveness changed in this layout step, a parent before its children.
 */
export function settleFlips(state: State, flips: readonly number[]): void {
  const left = new Map<number, number>();
  for (const id of flips) if (!state.live[id]) left.set(state.slot[id], id);
  for (const id of flips) {
    if (!state.live[id]) continue;
    const slot = state.slot[id];
    const former = left.get(slot);
    left.delete(slot);
    enqueueRules(state, id);
    // Conditions read the loaded value here until the field appears, and nothing below a conflict.
    enqueueAddressReaders(state, id);
    if (excludesContainer(state, id))
      touchTwinReaders(state, id, state.stored[slot], undefined);
    releaseKey(state, id);
    const continues =
      state.work.carried.delete(slot) ||
      (former !== undefined && !state.work.entering.has(former));
    if (!continues) state.work.entering.add(id);
    else continueField(state, id);
  }
  for (const slot of left.keys()) {
    if (forgetObservation(state, slot)) state.work.hasForgotten = true;
    if (state.heldAt[slot] !== state.operation) continue;
    journalWrite(state, state.heldAt, slot, state.heldAt[slot]);
    state.heldAt[slot] = -1;
  }
}
/**
 * Let a field that changed its type go on with the source it has, in the form the new type reads it. What lies below an
 * object or an array stays at its addresses while another type is shown. A container whose source is of another kind has
 * nothing below it.
 */
function continueField(state: State, id: number): void {
  const source = state.stored[state.slot[id]];
  if (state.kind[id] === LEAF)
    setLeaf(state, id, state.readAccepted[id](state, id, source));
  else if (matchesContainerKind(state.kind[id], source))
    divideRecord(state, id);
  else clearContents(state, id);
}
