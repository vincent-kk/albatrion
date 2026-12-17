import { ARRAY, LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { installTwinChildren } from './installTwinChildren';

/**
 * Install the supplied portions named by another type's layout at the same address.
 * @param state - The mounted state and operation journal.
 * @param id - The occurrence receiving the input.
 * @param value - The supplied portion.
 */
export function installAlternateLayouts(state: State, id: number, value: unknown): void {
  const kind = state.kind[id];
  const array = kind === ARRAY ? -1 : findLayoutTwin(state, id, ARRAY);
  if (array >= 0 && (Array.isArray(value) || state.items[array]?.length)) state.installValue[array](state, array, value, true);
  const object = kind === OBJECT ? -1 : findLayoutTwin(state, id, OBJECT);
  if (object >= 0) installTwinChildren(state, object, value, kind === LEAF && state.live[id]);
}
