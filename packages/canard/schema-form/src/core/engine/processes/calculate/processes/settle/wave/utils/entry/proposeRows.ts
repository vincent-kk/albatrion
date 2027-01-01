import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { holdRow } from '../../../utils/install/holdRow';
import { keepOwnRows } from '../../../utils/install/keepOwnRows';
import { listFields } from '../../../utils/install/listFields';
import { storeHidden } from '../../../utils/install/storeHidden';
import { wasFieldName } from '../../../utils/install/wasFieldName';
import { divideKept } from './divideKept';
import { parkPortions } from './parkPortions';

/**
 * Divide a list that a rule only proposed among its rows, by the declarations in effect as the wave started. A row that was a field's gets its
 * portion, any other one stays with the list, whose value there ends as soon as a field appears. A row that appears together with the list has
 * its portion only proposed, so its default comes first; one that appears a step later keeps it as its own, for by then it is what the list
 * holds. A field of another kind shows the list whole, without what its rows got.
 * @param state - The state after the field stored the value; journals the sources of the rows, which have yet to take theirs.
 * @param id - A live field that appears.
 * @param value - The value.
 */
export function proposeRows(
  state: State,
  id: number,
  value: readonly unknown[],
): void {
  const list = findLayoutTwin(state, id, ARRAY);
  if (list < 0) return;
  const items = state.items[list]!;
  // The list is divided here, so the declarations of this step do not divide it once more (`divideLoaded`, `holdOwnPlace`).
  state.work.loadedContainers.delete(list);
  for (let index = 0; index < value.length; index++) {
    const item = items[index];
    if (state.template[item].isUndeclared) continue;
    state.work.rows.delete(item);
    const isField = wasFieldName(state, item);
    if (!isField || list !== id) {
      storeHidden(state, item, isField ? value[index] : undefined);
      holdRow(state, item, isField ? undefined : value[index]);
      continue;
    }
    holdRow(state, item, undefined);
    // Most rows appear later, so a row without another type is not asked twice.
    const row = state.live[item] || state.selectionAt[item] ? findLiveTwin(state, item) : -1;
    if (row < 0) {
      divideKept(state, item);
      continue;
    }
    storeHidden(state, row, undefined);
    state.work.parkedValues.set(state.slot[row], {
      value: value[index],
      isPartial: false,
    });
    handDown(state, row);
  }
  if (list !== id)
    keepOwnRows(state, list, (row) => state.ownRows[state.slot[row]]);
}

/** Hand the portion of an object to its fields, and on to theirs. */
function handDown(state: State, id: number): void {
  const written = state.work.parkedValues.get(state.slot[id]);
  if (!written || state.kind[id] !== OBJECT) return;
  parkPortions(state, id, written, false);
  for (const field of listFields(state, id)) {
    const live = findLiveTwin(state, field);
    if (live >= 0) handDown(state, live);
  }
}
