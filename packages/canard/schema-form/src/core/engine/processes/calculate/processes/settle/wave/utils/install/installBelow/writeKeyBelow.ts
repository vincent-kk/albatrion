import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import { writeOwnKey } from '../../../../utils/install/writeOwnKey';
import {
  MISSING_POSITION,
  NOTHING_WRITTEN,
} from '../../../constants/unwritten';
import { joinHeld } from '../joinHeld';
import { openContainer } from '../openContainer';
import { placeWithin } from '../placeWithin';

/**
 * Write a key an object owns, or inside its value. An object without a value gets one, also when the key is cleared.
 * @param state - The state in the reaction phase; journals the record.
 * @param id - The object, live or hidden.
 * @param names - The key and the names below it.
 * @param value - The value, undefined to clear.
 * @param brought - What the input brought at the key, which stays.
 * @returns How many names the write changed something at, or why it changed nothing.
 */
export function writeKeyBelow(
  state: State,
  id: number,
  names: readonly string[],
  value: unknown,
  brought: unknown,
): number {
  if (!openContainer(state, id, OBJECT)) return NOTHING_WRITTEN;
  const slot = state.slot[id];
  const [name, ...rest] = names;
  const source = state.work.parked.get(slot)?.value ?? state.stored[slot];
  const held = isPlainObject(source) ? getOwnProperty(source, name) : undefined;
  const placed = placeWithin(held, rest, value);
  const next = joinHeld(brought, placed.value);
  const isChanged = !isPlainObject(source) || !isDeepSame(next, held);
  if (isChanged) writeOwnKey(state, id, name, next);
  if (!placed.hasPosition) return MISSING_POSITION;
  return isChanged && state.live[id] ? names.length : NOTHING_WRITTEN;
}
