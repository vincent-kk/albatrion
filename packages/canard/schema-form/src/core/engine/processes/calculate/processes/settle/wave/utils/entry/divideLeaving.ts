import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { listLeavingPlaces } from '../structure/listLeavingPlaces';
import { isLeaving } from './divideLeaving/isLeaving';
import { divideLoaded } from './divideLoaded';
import { holdOwnPlace } from '../../../utils/install/holdOwnPlace';
import { readDecided } from './readDecided';

/**
 * Divide what was written below a place the open layout step takes away by the declarations in effect before the step,
 * which received it. The declarations after the step offer nothing there, so a field would lose its value and a value no
 * field received would come back as one.
 * @param state - The state with the step decided and no liveness changed yet; takes the values out of `loadedContainers`
 *   and `rows`, and journals the records and the originals.
 */
export function divideLeaving(state: State): void {
  const { loadedContainers, rows } = state.work;
  if (loadedContainers.size === 0 && rows.size === 0) return;
  const places = listLeavingPlaces(state);
  if (places.slots.size === 0 && places.objects.size === 0) return;
  const known = new Map<number, boolean>();
  const leaves = (id: number) => isLeaving(state, places, known, id);
  const read = readDecided(state.snapshot);
  rows.takeEach(state, holdOwnPlace, read, leaves);
  loadedContainers.takeEach(state, divideGone, read, leaves);
}
/** Divide a value whose place shows no field once the step is done. */
function divideGone(state: State, id: number, read: ReadDecision): void {
  divideLoaded(state, id, read, true);
}
