import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { markChanged } from '../cells/markChanged';
import { setLeaf } from '../cells/setLeaf';
import { enqueueRules } from '../queue/enqueueRules';
import { forgetObservation } from '../queue/forgetObservation';

/**
 * Let one field start over from the source just installed: its rules have observed nothing, it joins the fields the
 * layout step supplies, and it reads the source now. The caller goes on with its children.
 * @param state - The state after the source was installed; journaled.
 * @param id - A live leaf, object or array.
 * @returns Whether the field is a container, whose children start over too.
 */
export function restartField(state: State, id: number): boolean {
  const slot = state.slot[id];
  forgetObservation(state, slot);
  enqueueRules(state, id);
  state.work.enteringFields.add(id);
  if (state.kind[id] !== LEAF) {
    markChanged(state, id);
    return true;
  }
  setLeaf(state, id, state.readAccepted[id](state, id, state.stored[slot]));
  return false;
}
