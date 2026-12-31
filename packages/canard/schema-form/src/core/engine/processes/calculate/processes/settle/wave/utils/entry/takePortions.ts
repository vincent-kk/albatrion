import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  LEAF,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { ParkedValue } from '../../../../../structures/state/types/parkedValue';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { clearUnplaced } from '../../../utils/install/clearUnplaced';
import { holdRow } from '../../../utils/install/holdRow';
import { listFields } from '../../../utils/install/listFields';
import { takesProposal } from '../../../utils/install/takesProposal';
import { wasFieldName } from '../../../utils/install/wasFieldName';
import { keepPortion } from './keepPortion';

/**
 * Let every place of a container that does not go on have what a rule gave it, or nothing, instead of what it kept: each
 * row and each named field that did not show as the wave started and does not show after the step. A name or a row that no
 * declaration in effect offered as the wave started belongs to the container, so its field gets nothing. What waits there without a field
 * gets nothing either.
 * @param state - The state after the grants of a layout step; its snapshot still shows the form the wave started with.
 *   Journals the sources.
 * @param id - An object or a list, or another field where such a value waits.
 * @param value - What the rule gave the container.
 */
export function takePortions(state: State, id: number, value: unknown): void {
  clearUnplaced(state, state.slot[id]);
  if (state.kind[id] === LEAF) return;
  const { live, selectionAt, snapshot, work } = state;
  const isList = state.kind[id] === ARRAY;
  const places = isList ? state.items[id]! : listFields(state, id);
  for (let index = 0; index < places.length; index++) {
    const place = places[index];
    if (live[place] || snapshot.live[place]) continue;
    if (
      selectionAt[place] &&
      (findLiveTwin(state, place) >= 0 || findLiveTwin(snapshot, place) >= 0)
    )
      continue;
    // The install has handed out the portion of a place it found hidden.
    const portion =
      work.parked.get(state.slot[place]) ??
      (isList
        ? readRow(state, place, value, index)
        : readField(state, place, value));
    const own = portion ? undefined : state.ownRows[state.slot[place]];
    keepPortion(state, place, portion);
    // A value the list shows itself at a row without a field stays with the list.
    if (own !== undefined) holdRow(state, place, own);
  }
}
/** Read what a list gives the field of a row, undefined where the row is the list's own. */
function readRow(
  state: State,
  row: number,
  value: unknown,
  index: number,
): ParkedValue | undefined {
  if (!wasFieldName(state, row)) return undefined;
  return { value: isArray(value) ? value[index] : undefined, isPartial: false };
}
/** Read what an object gives a named field, undefined where the name is a key of the object. */
function readField(
  state: State,
  field: number,
  value: unknown,
): ParkedValue | undefined {
  if (!takesProposal(state, field)) return undefined;
  const name = state.template[field].key[state.local[field]];
  return {
    value: isPlainObject(value) ? getOwnProperty(value, name) : undefined,
    isPartial: false,
  };
}
