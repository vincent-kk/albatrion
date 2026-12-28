import { getOwnProperty } from '@winglet/common-utils/object';

import { isCanonicalArrayIndex } from '@/schema-form/core/engine/foundations/utils/paths/isCanonicalArrayIndex';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { isContainer } from '../../../../../structures/state/utils/values/isContainer';
import { MISSING_POSITION, NOTHING_WRITTEN } from '../../constants/unwritten';
import { writeKeyBelow } from './installBelow/writeKeyBelow';
import { writeRowBelow } from './installBelow/writeRowBelow';
import { installWhole } from './installWhole';
import { joinHeld } from './joinHeld';
import { placeWithin } from './placeWithin';

/**
 * Write below the last field of an address, inside the value that field holds: a key of an object, a row of a list
 * without `items`, or a part of any other field's value, which then is an object or a list. Values the input brought
 * there stay.
 * @param state - The state in the reaction phase; journals the sources.
 * @param id - The field.
 * @param names - The rest of the address, at least one name.
 * @param value - The value, undefined to clear.
 * @returns How many of the names are part of the address the write changed, or why it changed none.
 */
export function installBelow(
  state: State,
  id: number,
  names: readonly string[],
  value: unknown,
): number {
  const slot = state.slot[id];
  const kind = state.kind[id];
  const brought =
    state.heldAt[slot] === state.operation
      ? (state.work.heldRecords.get(slot) ?? state.stored[slot])
      : undefined;
  const part = isContainer(brought)
    ? getOwnProperty(brought, names[0])
    : undefined;
  if (kind === OBJECT) return writeKeyBelow(state, id, names, value, part);
  if (kind === ARRAY && isCanonicalArrayIndex(names[0]))
    return writeRowBelow(state, id, names, value, part);
  const source = state.work.parked.get(slot)?.value ?? state.stored[slot];
  const placed = placeWithin(source, names, value);
  const isChanged = installWhole(state, id, joinHeld(brought, placed.value));
  if (!placed.hasPosition) return MISSING_POSITION;
  return isChanged ? 0 : NOTHING_WRITTEN;
}
