import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../../structures/state/types/state';
import { changesNothing } from '../../writes/changesNothing';
import { collectAlternateWrites } from './collectAlternateWrites';
import type { MergeWrites } from './collectMergeWrites';
import { overlayRecord } from './overlayRecord';

/**
 * Collect the writes of a plain object merged into a live field that is laid out as no object. The patch overlays the object
 * its address keeps, whether the field shows it whole, shows another type or cannot read it; it replaces any other value.
 * @param state - The state before the operation.
 * @param id - The field, a leaf or a list.
 * @param patch - The copied patch, including explicitly cleared names.
 * @param writes - Gains the writes.
 */
export function collectWholeMerge(
  state: State,
  id: number,
  patch: Record<string, unknown>,
  { shown, hidden }: MergeWrites,
): void {
  const value = overlayRecord(readKeptRecord(state, id), patch);
  if (!changesNothing(state, id, value))
    shown.push({ kind: 'patched', target: id, value });
  collectAlternateWrites(state, id, patch, hidden);
}
/** Read the object that an address keeps. The type that applies may take none, and a merge keeps the keys it does not name. */
function readKeptRecord(
  state: State,
  id: number,
): Record<string, unknown> | undefined {
  const record = state.stored[state.slot[id]];
  return isPlainObject(record) ? record : undefined;
}
