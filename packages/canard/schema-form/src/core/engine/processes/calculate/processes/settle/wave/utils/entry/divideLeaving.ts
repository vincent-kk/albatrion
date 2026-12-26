import type { State } from '../../../../../structures/state/types/state';
import { listLeavingPlaces } from '../structure/listLeavingPlaces';
import { type Standing, readStanding } from './divideLeaving/readStanding';
import { divideLoaded } from './divideLoaded';
import { takeMatching } from './divideLoaded/takeMatching';
import { divideObject } from './divideObject';
import { holdOwnRows } from './holdOwnRows';

/**
 * Divide what was written below a place the open layout step takes away by the declarations in effect before the step,
 * which received it. The declarations after the step offer nothing there, so a field would lose its value and a value no
 * field received would come back as one.
 * @param state - The state with the step decided and no liveness changed yet; takes the values out of `received`,
 *   `loaded` and `rows`, and journals the records and the originals.
 */
export function divideLeaving(state: State): void {
  const { received, loaded, rows, former } = state.work;
  if (received.size === 0 && loaded.length === 0 && rows.size === 0) return;
  const places = listLeavingPlaces(state);
  if (places.slots.size === 0 && places.objects.size === 0) return;
  const known = new Map<number, Standing>();
  const isLeaving = (id: number) =>
    readStanding(state, places, known, id) === 'leaves';
  const read = (id: number) =>
    former.has(id) ? former.get(id) : state.solved[id];
  for (const id of received)
    if (isLeaving(id)) {
      received.delete(id);
      divideObject(state, id, read);
    }
  const leavingRows = [...rows].filter(isLeaving);
  for (const row of leavingRows) rows.delete(row);
  holdOwnRows(state, leavingRows, read);
  divideLoaded(state, state, takeMatching(loaded, isLeaving), read);
}
