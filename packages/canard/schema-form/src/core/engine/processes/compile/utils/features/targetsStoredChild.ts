import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { hasStoredDerivation } from './hasStoredDerivation';
import { readStoredChildEdge } from './readStoredChildEdge';
import type { StoredDerivation, StoredVirtualTarget } from './storedDerivation';

/**
 * Bind parent, fragment and virtual derivations to an existing real child.
 * @param owners - All authored contributors at the parent address.
 * @param part - Typed key of the prospective real child.
 * @param groups - Authored virtual targets on the parent.
 * @returns Whether any owner directs a derived rule to the child.
 */
export function targetsStoredChild(
  owners: readonly StoredDerivation[],
  part: string | number,
  groups: readonly StoredVirtualTarget[],
): boolean {
  if (
    owners.some(
      ({ schema, isFragment }) =>
        isFragment &&
        hasStoredDerivation(schema.controls) &&
        readStoredChildEdge(schema, part) !== undefined,
    )
  )
    return true;
  if (typeof part === 'number') return false;
  const views = groups.filter(({ members }) => members.includes(part));
  if (views.some(({ hasDerivation }) => hasDerivation)) return true;
  const names = [part, ...views.map(({ name }) => name)];
  return owners.some(
    ({ schema: { controls } }) =>
      isPlainObject(controls) &&
      isArray(controls.fields) &&
      controls.fields.some((entry) => {
        if (!isPlainObject(entry) || !hasStoredDerivation(entry.controls))
          return false;
        const { targets } = entry;
        return isArray(targets) && names.some((name) => targets.includes(name));
      }),
  );
}
