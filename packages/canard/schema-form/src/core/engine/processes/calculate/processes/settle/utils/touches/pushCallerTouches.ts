import { isPlainObject } from '@winglet/common-utils/filter';

import {
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Touch } from '../../../../structures/contract/types/operationOutcome';

/**
 * Append the exact addresses a caller's write touched (contract `SettledOutcome.touches`: "Addresses written, exact";
 * the product's recordAddressedWrite.ts:20-29): a replace, or a merge whose value is not a plain object, touches its
 * address whole; a merge of a plain object touches its address in part, then each key the value names, in the value's
 * key order, by the same rule. Work: one touch per key the value names, at any depth.
 * @param touches - The operation's touches; gains the caller's touches.
 * @param segments - The written address.
 * @param value - The written value; a merge's is the copy made on entry (never the caller's object, whose getters are
 * read once, MODEL 63); read only.
 * @param isMerge - Whether the write names keys only (`merge`).
 */
export function pushCallerTouches(touches: Touch[], segments: readonly (string | number)[], value: unknown, isMerge: boolean): void {
  if (!isMerge || !isPlainObject(value)) {
    touches.push({ segments, isWhole: true, writer: WRITER_KIND_CALLER });
    return;
  }
  touches.push({ segments, isWhole: false, writer: WRITER_KIND_CALLER });
  for (const key of Object.keys(value)) pushCallerTouches(touches, [...segments, key], value[key], true);
}
