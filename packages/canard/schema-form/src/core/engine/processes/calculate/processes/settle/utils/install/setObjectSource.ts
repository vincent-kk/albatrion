import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { acceptsNullContainer } from '../../../../structures/state/utils/readings/acceptsNullContainer';
import { markChanged } from '../cells/markChanged';
import { setStored } from '../cells/setStored';
import { touchChildren } from '../queue/touchChildren';
import { changesVacancy } from './changesVacancy';
import { touchKeyReaders } from './touchKeyReaders';
import { touchUnownedReaders } from './touchUnownedReaders';

/**
 * Store an object's source and mark it changed when its extras or whole reading change, or when an array
 * item becomes vacant or stops being so. An accepted non-plain object reads as itself, so installing or replacing one requires a rebuild even if no child changes.
 * @param state - The mounted state; journals the source and marks the live object for recomputation and commit.
 * @param id - The occurrence receiving the object source.
 * @param value - The source to store.
 * @param hasChangedExtras - Whether the write replaces the object's undeclared keys.
 * @param changedKeys - The keys in which the source differs from the stored one, from a writer that changes these only.
 */
export function setObjectSource(
  state: State,
  id: number,
  value: unknown,
  hasChangedExtras = false,
  changedKeys?: readonly string[],
): void {
  const slot = state.slot[id];
  const before = state.stored[slot];
  const vacancy = changesVacancy(state, id, value);
  setStored(state, slot, value);
  if (state.graph.readsUnowned && before !== value)
    if (state.graph.hasConditions)
      touchUnownedReaders(
        state,
        id,
        readOwn(state, before),
        readOwn(state, value),
        changedKeys,
      );
    // Every declared field shows, so an undeclared name reads as the record holds it, divided or not.
    else touchKeyReaders(state, id, before, value, changedKeys);
  const nullChanged =
    (before === null) !== (value === null) && acceptsNullContainer(state, id);
  if (
    state.live[id] &&
    (vacancy ||
      nullChanged ||
      hasChangedExtras ||
      (before !== value && (isOpaqueObject(before) || isOpaqueObject(value))))
  )
    markChanged(state, id);
  if (nullChanged) touchChildren(state, id);
}

/** The record of an object that holds what the object owns; a record still holding its fields' portions is none. */
const readOwn = (state: State, record: unknown): unknown =>
  isPlainObject(record) && state.ownRecords.has(record) ? record : undefined;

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
