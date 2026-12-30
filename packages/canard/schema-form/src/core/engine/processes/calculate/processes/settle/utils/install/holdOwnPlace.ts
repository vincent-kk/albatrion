import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { ReadDecision } from '../../../../structures/state/types/readDecision';
import type { State } from '../../../../structures/state/types/state';
import { isReservedName } from '../../../../structures/state/utils/readings/isReservedName';
import { readPayload } from '../../../../structures/state/utils/readings/readPayload';
import { holdRow } from './holdRow';
import { releaseKey } from './releaseKey';
import { storeHidden } from './storeHidden';

/**
 * Decide who has the value of one row or of one name, which both the field there and the container around it hold until now: the
 * container where no declaration that applies offers a field, else the field. What stands beside it is not touched.
 * @param state - The state; journals the source of the field and the row or the record of the container.
 * @param place - A row, or a part that was loaded alone, that got a value and that only a condition declares.
 * @param read - Reads the conditions that offer the place when they are not the ones in effect.
 */
export function holdOwnPlace(
  state: State,
  place: number,
  read?: ReadDecision,
): void {
  if (isReservedName(state, place, read)) return releaseKey(state, place);
  const value = readPayload(state, state.slot[place]);
  // Nothing below the place is a field's source, and the record of an object has the value of a name already.
  storeHidden(state, place, undefined);
  if (state.kind[state.parent[place]] === ARRAY) holdRow(state, place, value);
}
