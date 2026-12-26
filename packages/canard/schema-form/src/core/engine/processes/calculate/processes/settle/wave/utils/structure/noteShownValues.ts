import { isArray } from '@winglet/common-utils/filter';

import {
  ARRAY,
  LEAF,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { noteReadExtent } from './noteReadExtent';
import { readShownValue } from './readShownValue';

/**
 * Read what the conditions of the open layout step could read where the step may show a container, and note the lists on
 * show that have more rows than that.
 * @param state - The state before the selections and the liveness of the step change; `readExtents` gains the lists.
 * @param form - The form the conditions read.
 * @returns The values by queued occurrence. An address without a value is left out.
 */
export function noteShownValues(
  state: State,
  form: FormReading,
): ReadonlyMap<number, unknown> {
  const shown = new Map<number, unknown>();
  const lists = new Set<number>();
  for (const id of state.work.layoutQueue) {
    lists.add(state.parent[id]);
    const map = state.instanceMap[id];
    const twins = state.selectionAt[id]?.twins ?? [state.local[id]];
    if (twins.every((twin) => state.kind[map[twin]] === LEAF)) continue;
    for (const twin of twins) lists.add(map[twin]);
    const value = readShownValue(form, id);
    if (value !== undefined) shown.set(id, value);
  }
  for (const id of lists) limitRows(state, form, id);
  return shown;
}
/** Note a list on show when the form reads fewer rows of it, as while it was hidden or had a type conflict. */
function limitRows(state: State, form: FormReading, list: number): void {
  if (state.kind[list] !== ARRAY || !state.live[list]) return;
  const value = readShownValue(form, list);
  // A row the input added to a list on show has no place in the source yet.
  if (isArray(value)) return;
  noteReadExtent(state, list, value);
}
