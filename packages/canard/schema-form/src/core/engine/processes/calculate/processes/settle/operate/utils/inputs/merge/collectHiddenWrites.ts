import { isPlainObject } from '@winglet/common-utils/filter';

import {
  OBJECT,
  VIRTUAL,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { isClosedRegion } from '../../../../../../structures/state/utils/address/isClosedRegion';
import { isExtraKey } from '../../../../../../structures/state/utils/readings/isExtraKey';
import { findLayoutTwin } from '../../../../../../structures/state/utils/selections/findLayoutTwin';
import type { FieldWrite } from '../../writes/runWrites';
import { overlayRecord } from './overlayRecord';

/**
 * Collect the portions a merge has for a hidden address, laid over what the fields there keep. They reach a field only
 * if the same input shows it.
 * @param state - The state before the operation.
 * @param address - The first occurrence at the address, not live. Any of its declarations may be the one of an object.
 * @param portion - The copied portion.
 * @param writes - Gains the writes, an object before its children.
 */
export function collectHiddenWrites(
  state: State,
  address: number,
  portion: unknown,
  writes: FieldWrite[],
): void {
  if (state.kind[address] === VIRTUAL) return;
  const layout = findLayoutTwin(state, address, OBJECT);
  const id = layout < 0 ? address : layout;
  const stored = state.stored[state.slot[id]];
  const isRegion = isClosedRegion(state, id);
  if (!isPlainObject(portion) || state.kind[id] !== OBJECT || isRegion)
    return void writes.push({
      kind: 'value',
      target: id,
      value: isPlainObject(portion)
        ? overlayRecord(isRegion ? undefined : stored, portion)
        : portion,
    });
  const own = isPlainObject(stored) ? stored : undefined;
  if (!own) writes.push({ kind: 'object', target: id });
  const named = state.contentTemplate[id].childByKey[state.contentLocal[id]]!;
  for (const key of Object.keys(portion)) {
    const value = portion[key];
    const before =
      own && isExtraKey(state, id, own, key) ? own[key] : undefined;
    writes.push({
      kind: 'key',
      target: id,
      key,
      value: isPlainObject(value) ? overlayRecord(before, value) : value,
    });
    const [first] = named.get(key) ?? [];
    if (first !== undefined)
      collectHiddenWrites(state, state.contentMap[id][first], value, writes);
  }
}
