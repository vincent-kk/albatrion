import {
  readFormattedPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { ProjectedField } from '../../../../../../types/projectedField';

/** Child ordinals of one version of the actual projection. */
const childOrdinals = new WeakMap<readonly ProjectedField[], ReadonlyMap<string | undefined, readonly number[]>>();

/**
 * Select binding branches by their actual addresses while preserving layout order.
 * @param root - Canonical projection or the projection left by preceding components
 * @param addresses - Read and writer pointers excluding the context channel
 * @returns Every direct branch able to supply a fact at the requested addresses
 */
export function selectBindingChildren(
  root: ProjectedField,
  addresses: readonly string[],
): readonly ProjectedField[] {
  const children = root.equationChildren ?? root.children;
  if (addresses.includes('')) return children;
  let ordinals = childOrdinals.get(children);
  if (!ordinals) {
    const index = new Map<string | undefined, number[]>();
    for (const [ordinal, child] of children.entries()) {
      const segment = readFormattedPointerSegment(child.pointer, 0);
      const matches = index.get(segment);
      if (matches) matches.push(ordinal);
      else index.set(segment, [ordinal]);
    }
    ordinals = index;
    childOrdinals.set(children, ordinals);
  }
  const matches = new Set(ordinals.get(undefined));
  for (const address of addresses) {
    const branch = ordinals.get(readFormattedPointerSegment(address, 0));
    if (!branch) return children;
    for (const ordinal of branch) matches.add(ordinal);
  }
  return [...matches].sort((left, right) => left - right).map((ordinal) => children[ordinal]);
}
