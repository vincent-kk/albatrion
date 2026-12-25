import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../structures/state/utils/selections/findLiveTwin';
import { markChanged } from '../cells/markChanged';
import { setLeaf } from '../cells/setLeaf';
import { enqueueAddressReaders } from '../queue/enqueueAddressReaders';
import { enqueueRules } from '../queue/enqueueRules';
import { forgetObservation } from '../queue/forgetObservation';
import { touchChildren } from '../queue/touchChildren';
import { enterRow } from './enterRow';

/**
 * Let the live fields of a subtree start over from the sources just installed: they read them now, forget what their
 * rules observed and join the fields the layout step supplies. A field that is not live waits for that step, as do
 * the children of a container that can hold null, and a row
 * the subtree did not have starts with `enterRow`.
 * @param state - The state after the sources were installed.
 * @param id - The root of the subtree.
 */
export function restartFields(state: State, id: number): void {
  if (!state.live[id]) {
    enqueueAddressReaders(state, id);
    return void state.work.layoutQueue.add(id);
  }
  const kind = state.kind[id];
  if (kind !== LEAF && kind !== OBJECT && kind !== ARRAY) return;
  forgetObservation(state, state.slot[id]);
  enqueueRules(state, id);
  state.work.entering.add(id);
  if (kind === LEAF)
    return setLeaf(
      state,
      id,
      state.readAccepted[id](state, id, state.stored[state.slot[id]]),
    );
  markChanged(state, id);
  if (state.template[id].sourceRoutes?.has(state.local[id]))
    touchChildren(state, id);
  if (kind === ARRAY)
    for (const item of state.items[id] ?? []) {
      const field = findLiveTwin(state, item);
      if (field < 0) enterRow(state, item);
      else restartFields(state, field);
    }
  const map = state.instanceMap[id];
  for (const child of state.template[id].children[state.local[id]])
    restartFields(state, map[child]);
}
