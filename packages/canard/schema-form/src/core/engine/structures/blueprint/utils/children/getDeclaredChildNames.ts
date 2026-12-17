import { map as mapArray } from '@winglet/common-utils/array';

import { getHostDerived } from '../../../../foundations/utils/cache/derivedRecords';
import type { BlueprintNode } from '../../types/node';

/** Immutable child-name indexes live only while their analyzed template lives. */

/**
 * Reuse declared child-name membership across routing, writes and projected reads.
 * @param template - Immutable analyzed node shared by runtime occurrences
 * @returns Cached declared names; callers must not mutate this blueprint-owned index
 */
export const getDeclaredChildNames = (
  template: BlueprintNode,
): ReadonlySet<string> => {
  let names = getHostDerived<'declaredNames', ReadonlySet<string>>(
    template,
  ).declaredNames;
  if (!names) {
    template.materializeChildren?.();
    names = new Set(mapArray(template.childEntries, (entry) => entry.name));
    getHostDerived<'declaredNames', ReadonlySet<string>>(
      template,
    ).declaredNames = names;
  }
  return names;
};
