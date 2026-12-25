import { isEmptyObject, isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { acceptsNullContainer } from '../../../../structures/state/utils/readings/acceptsNullContainer';
import { markChanged } from '../cells/markChanged';
import { setStored } from '../cells/setStored';
import { touchChildren } from '../queue/touchChildren';
import { changesVacancy } from './changesVacancy';
import { readOwnKeys } from './readOwnKeys';
import { touchUnownedReaders } from './touchUnownedReaders';

/**
 * Store an object's source and mark it changed when its extras or whole reading change, or when an array
 * item becomes vacant or stops being so. An accepted non-plain object reads as itself, so installing or replacing one requires a rebuild even if no child changes.
 * @param state - The mounted state; journals the source and marks the live object for recomputation and commit.
 * @param id - The occurrence receiving the object source.
 * @param value - The source to store.
 * @param changedKeys - The keys the write can change, from a writer that keeps every other one. Without them the write
 *   replaces the whole record.
 */
export function setObjectSource(
  state: State,
  id: number,
  value: unknown,
  changedKeys?: readonly string[],
): void {
  const slot = state.slot[id];
  const before = state.stored[slot];
  const vacancy = changesVacancy(state, id, value);
  const held = readOwnKeys(state, id, before, changedKeys);
  const holds = readOwnKeys(state, id, value, changedKeys);
  setStored(state, slot, value);
  if (state.graph.readsUnowned) touchUnownedReaders(state, id, held, holds);
  const nullChanged =
    (before === null) !== (value === null) && acceptsNullContainer(state, id);
  if (
    state.live[id] &&
    (vacancy ||
      nullChanged ||
      !isEmptyObject(held) ||
      !isEmptyObject(holds) ||
      (before !== value && (isOpaqueObject(before) || isOpaqueObject(value))))
  )
    markChanged(state, id);
  if (nullChanged) touchChildren(state, id);
}

/**
 * Identify a value an object field reads whole.
 * @param value - The stored source of an object field.
 * @returns True for a non-plain object other than an array.
 */
function isOpaqueObject(value: unknown): boolean {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !isPlainObject(value)
  );
}
