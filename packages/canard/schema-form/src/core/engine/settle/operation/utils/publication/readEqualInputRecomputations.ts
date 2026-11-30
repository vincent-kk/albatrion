import { equals } from '@winglet/common-utils/object';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { InstanceId } from '../../../types/address';
import type { MemoryByInstance } from '../../../types/fieldMemory';
import type { SolvedView } from '../../../types/solvedState';

/**
 * Name the formula recomputations whose inputs are the same at both endpoints of the operation.
 * The comparison key is the one the staleness rule compares, so equal keys mean the formula reads the same values in the
 * incoming and the final solution and only a state between them made it recompute.
 * @param recomputed - Lifetimes whose source a derived advance of this operation replaced
 * @param incoming - Memory of the previous commit, holding each formula's key at the first endpoint; valid only before
 * this operation's commit stores its memory in place
 * @param final - Memory at the final checkpoint, holding each formula's key at the last endpoint
 * @param view - Final solution, whose live fields give the current pointers
 * @returns Pointers of live recomputed fields whose key is defined and equal at both endpoints; absent when there is none
 */
export function readEqualInputRecomputations(
  recomputed: ReadonlySet<InstanceId>,
  incoming: MemoryByInstance,
  final: MemoryByInstance,
  view: SolvedView,
): ReadonlySet<string> | undefined {
  let pointers: Set<string> | undefined;
  for (const instance of recomputed) {
    const field = view.fields.get(instance);
    const before = incoming.get(instance)?.derivedKey;
    if (
      field === undefined ||
      before === undefined ||
      !equals(before, final.get(instance)?.derivedKey)
    )
      continue;
    (pointers ??= new Set()).add(joinPointer(field.path.map(String)));
  }
  return pointers;
}
