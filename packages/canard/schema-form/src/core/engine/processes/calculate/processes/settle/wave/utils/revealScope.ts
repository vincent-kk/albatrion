import {
  ARRAY,
  LEAF,
  VIRTUAL,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { markChanged } from '../../utils/cells/markChanged';
import { setLeaf } from '../../utils/cells/setLeaf';
import { touchTwinReaders } from '../../utils/install/touchTwinReaders';
import { expandPropertyRegion } from '../../utils/instances/expandPropertyRegion';
import { enqueueAddressReaders } from '../../utils/queue/enqueueAddressReaders';
import { enqueueRules } from '../../utils/queue/enqueueRules';
import { forgetObservation } from '../../utils/queue/forgetObservation';
import { pickInitialTwin } from './revealScope/pickInitialTwin';
import { isAdmitted } from './structure/relive/isAdmitted';
import { recordFlip } from './structure/relive/recordFlip';

/**
 * Show every field of a loaded subtree that no fragment has to be chosen for, so its conditions first read the loaded
 * data as it stands, before any default and whether or not a field will stay visible. Every field starts over: its rules have observed nothing. The
 * first layout step then hides what the conditions exclude.
 * @param state - The state after the data was stored; lists the fields as entering, and for the layout step where
 *   something but the data decides which of them stay.
 * @param id - The root of the subtree, at any of the occurrences of its address.
 * @param shown - The occurrence that shows the root already, because the conditions around it stay as they are.
 */
export function revealScope(state: State, id: number, shown?: number): void {
  if (state.kind[id] === VIRTUAL) return void state.work.layoutQueue.add(id);
  const field = shown ?? pickInitialTwin(state, id);
  if (field === undefined) {
    enqueueAddressReaders(state, id);
    touchTwinReaders(state, id, undefined, state.stored[state.slot[id]]);
    return void state.work.layoutQueue.add(id);
  }
  expandPropertyRegion(state, field);
  if (!state.live[field]) recordFlip(state, field, true);
  forgetObservation(state, state.slot[field]);
  enqueueRules(state, field);
  state.work.entering.add(field);
  if (state.graph.hasConditions) state.work.layoutQueue.add(id);
  if (state.kind[field] === LEAF)
    return setLeaf(
      state,
      field,
      state.readAccepted[field](state, field, state.stored[state.slot[field]]),
    );
  markChanged(state, field);
  if (state.kind[field] === ARRAY)
    for (const item of state.items[field]!) revealChild(state, field, item);
  const map = state.instanceMap[field];
  for (const child of state.template[field].children[state.local[field]])
    if (state.slot[map[child]] === map[child])
      revealChild(state, field, map[child]);
}
/** Reveal a child its parent's source admits; any other one follows its parent in the layout step. */
function revealChild(state: State, parent: number, child: number): void {
  if (isAdmitted(state, parent, child)) revealScope(state, child);
  else state.work.layoutQueue.add(child);
}
