import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../structures/state/utils/selections/findLiveTwin';
import { enqueueAddressReaders } from '../queue/enqueueAddressReaders';
import { touchChildren } from '../queue/touchChildren';
import { enterRow } from './enterRow';
import { restartField } from './restartField';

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
  if (!restartField(state, id)) return;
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
