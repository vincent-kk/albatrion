import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../structures/state/utils/selections/resolveLiveItem';
import { readRef } from './readRef';

/**
 * List the lifetimes that rows showed at the last boundary. A row whose fields a condition hid keeps its ref for the
 * day it shows again, but nobody saw it, so an edit neither moves nor ends it for the reader of the outcome.
 * @param engineState - The engine state; reads the readings of the last boundary.
 * @param state - The core state before the edit.
 * @param items - Rows in position order.
 * @returns One ref per row, or -1 for a row that showed no field.
 */
export function listShownRefs(
  engineState: EngineState,
  state: State,
  items: readonly number[],
): number[] {
  return items.map((item) => {
    const ref = readRef(engineState, state, resolveLiveItem(state, item));
    return engineState.readings.get(ref) ? ref : -1;
  });
}
