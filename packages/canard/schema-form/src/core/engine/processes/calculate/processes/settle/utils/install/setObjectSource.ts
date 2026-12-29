import { isEmptyObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { acceptsNullContainer } from '../../../../structures/state/utils/readings/acceptsNullContainer';
import { isOpaqueObject } from '../../../../structures/state/utils/values/isOpaqueObject';
import { markChanged } from '../cells/markChanged';
import { setStored } from '../cells/setStored';
import { touchChildren } from '../queue/touchChildren';
import { changesVacancy } from './changesVacancy';
import { readOwnKeys } from './readOwnKeys';

/**
 * Store an object's source and mark it changed when its extras or whole reading change, or when an array
 * item becomes vacant or stops being so. An accepted non-plain object reads as itself, so installing or replacing one requires a rebuild even if no child changes.
 * The fields below are decided again when a value the object reads whole (`closesFields`) arrives or leaves.
 * @param state - The mounted state; journals the source, marks the live object for recomputation and commit, and lets
 *   the next layout step decide its children.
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
  setStored(state, slot, value, changedKeys);
  const nullChanged =
    (before === null) !== (value === null) && acceptsNullContainer(state, id);
  const wasOpaque = before !== value && isOpaqueObject(before);
  const isOpaque = before !== value && isOpaqueObject(value);
  if (
    state.live[id] &&
    (vacancy ||
      nullChanged ||
      wasOpaque ||
      isOpaque ||
      !isEmptyObject(held) ||
      !isEmptyObject(holds))
  )
    markChanged(state, id);
  if (nullChanged || wasOpaque !== isOpaque) touchChildren(state, id);
}
