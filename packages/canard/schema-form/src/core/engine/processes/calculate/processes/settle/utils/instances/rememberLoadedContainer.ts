import { isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { hasNullContainerSource } from '../../../../structures/state/utils/readings/hasNullContainerSource';

/**
 * Record the accepted initial container extent for subsequent compound injection writes (MODEL 387, 397).
 * @param state - The state installing its load data.
 * @param id - The occurrence receiving an initial portion.
 * @param value - The possibly rejected input.
 */
export function rememberLoadedContainer(state: State, id: number, value: unknown): void {
  const injectionState = state.injections!;
  if (injectionState.writeAncestry) return;
  if (hasNullContainerSource(state, id)) state.protectedSlots.add(state.slot[id]);
  if ((state.kind[id] === ARRAY && Array.isArray(value)) || (state.kind[id] === OBJECT && isPlainObject(value)))
    injectionState.loadedContainers.set(id, value);
}
