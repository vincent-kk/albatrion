import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../../structures/state/types/state';
import { commit } from '../../../commit';
import { settleWaves } from '../../../wave';
import { forgetParked } from '../../../utils/install/forgetParked';
import { installAt } from '../../../utils/install/installAt';
import { keepKeyOrder } from '../../../utils/install/keepKeyOrder';
import { writeOwnKeys } from '../../../utils/install/writeOwnKeys';
import { beginOperation } from './beginOperation';
import { openObject } from './runWrites/openObject';

/** One change of an input that writes several places, with its value copied on entry. */
export type FieldWrite =
  /** The whole value of a field. */
  | { readonly kind: 'value'; readonly target: number; readonly value: unknown }
  /**
   * What a field holds under a patch. The fields of its other layouts keep what the patch does not name; what it does
   * name follows as writes of their own.
   */
  | {
      readonly kind: 'patched';
      readonly target: number;
      readonly value: unknown;
    }
  /** An empty source for an object without one, whose children stay as they are. */
  | { readonly kind: 'object'; readonly target: number }
  /** One key an object owns; `undefined` removes it. */
  | {
      readonly kind: 'key';
      readonly target: number;
      readonly key: string;
      readonly value: unknown;
    };

/**
 * Run ordered writes (of a group write or a merge) as one operation that is settled and committed; nothing happens
 * when `writes` is empty, that is when every write was dropped.
 * @param state - The mounted state between two inputs; the record and the journal of the last one are empty (`closeInput`).
 * @param writes - The changes in write order.
 */
export function runWrites(state: State, writes: readonly FieldWrite[]) {
  if (writes.length === 0) return;
  beginOperation(state);
  for (const write of writes) installWrite(state, write);
  settleWaves(state);
  commit(state);
}
/** Install one change by its kind. */
function installWrite(state: State, write: FieldWrite): void {
  const { target } = write;
  if (write.kind === 'object') return openObject(state, target);
  if (write.kind === 'key')
    return writeOwnKeys(state, target, [
      [write.key, removeUndefined(write.value, COPY_REMOVE_UNDEFINED_OPTIONS)],
    ]);
  installAt(state, target, keepKeyOrder(state, target, write.value), 'input');
  if (write.kind === 'patched') forgetPortions(state, target);
}
/** Drop the portions an installed value parked for the fields of the other layouts of its address. */
function forgetPortions(state: State, id: number): void {
  const map = state.instanceMap[id];
  for (const local of state.selectionAt[id]?.twins ?? [])
    for (const child of state.contentTemplate[map[local]].children[state.contentLocal[map[local]]] ?? [])
      if (map[local] !== id) forgetParked(state, state.contentMap[map[local]][child]);
}
