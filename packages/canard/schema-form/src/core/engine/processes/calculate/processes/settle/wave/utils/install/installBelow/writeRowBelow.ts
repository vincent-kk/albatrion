import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import { holdRow } from '../../../../utils/install/holdRow';
import {
  MISSING_POSITION,
  NOTHING_WRITTEN,
} from '../../../constants/unwritten';
import { joinHeld } from '../joinHeld';
import { openContainer } from '../openContainer';
import { placeWithin } from '../placeWithin';
import { reachPosition } from '../position/reachPosition';

/**
 * Write a row that no declaration makes a field, or inside its value. The list holds that value itself.
 * @param state - The state in the reaction phase; journals the row.
 * @param id - The list, live or hidden.
 * @param names - The position and the names below it.
 * @param value - The value, undefined to empty the row.
 * @param brought - What the input brought at the position, which stays.
 * @returns How many names the write changed something at, or why it changed nothing.
 */
export function writeRowBelow(
  state: State,
  id: number,
  names: readonly string[],
  value: unknown,
  brought: unknown,
): number {
  if (!openContainer(state, id, ARRAY)) return NOTHING_WRITTEN;
  const [position, ...rest] = names;
  const row = reachPosition(state, id, Number(position));
  if (row < 0) return row;
  const held = state.ownRows[state.slot[row]];
  const placed = placeWithin(held, rest, value);
  const next = joinHeld(brought, placed.value);
  const isChanged = !isDeepSame(next, held);
  if (isChanged) holdRow(state, row, next);
  if (!placed.hasPosition) return MISSING_POSITION;
  return isChanged && state.live[id] ? names.length : NOTHING_WRITTEN;
}
