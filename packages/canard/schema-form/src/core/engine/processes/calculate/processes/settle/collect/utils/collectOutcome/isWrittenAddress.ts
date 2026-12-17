import {
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Touch } from '../../../../../structures/contract/types/operationOutcome';

/**
 * Tell whether the caller's write wrote an address (contract `MisfitNotice.origin`: "`write`: the address was written
 * here"): a caller touch at the address, or a whole caller touch above it, which replaces everything below (contract
 * `Touch.isWhole`; the product's writtenPaths, applyStepWrite.ts:170-173). Work: O(touches x depth).
 * @param touches - The operation's touches.
 * @param segments - The address.
 * @returns True when the caller wrote the address.
 */
export function isWrittenAddress(touches: readonly Touch[], segments: readonly (string | number)[]): boolean {
  for (const { segments: at, isWhole, writer } of touches) {
    if (writer !== WRITER_KIND_CALLER || at.length > segments.length || (!isWhole && at.length !== segments.length)) continue;
    let index = 0;
    while (index < at.length && String(at[index]) === String(segments[index])) index++;
    if (index === at.length) return true;
  }
  return false;
}
