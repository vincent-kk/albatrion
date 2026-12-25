import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../structures/state/utils/selections/resolveLiveItem';
import { readRef } from './readRef';

/**
 * List the lifetimes rows hold before an edit. A hidden row has its place in the list and no lifetime, so an edit
 * neither moves nor ends one there.
 * @param engineState - The engine state.
 * @param state - The core state before the edit.
 * @param items - Rows in position order.
 * @returns One ref per row, or -1 for a row that shows no field.
 */
export function listShownRefs(
  engineState: EngineState,
  state: State,
  items: readonly number[],
): number[] {
  return items.map((item) =>
    readRef(engineState, state, resolveLiveItem(state, item)),
  );
}
