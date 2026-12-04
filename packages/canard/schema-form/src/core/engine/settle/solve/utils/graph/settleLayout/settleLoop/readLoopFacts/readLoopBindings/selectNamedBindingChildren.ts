import { readPointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintNode } from '../../../../../../../../blueprint';
import type { ProjectedField } from '../../../../../../types/projectedField';

/** Immutable named-child ordinals of each template that supplies loop facts. */
const positionsByTemplate = new WeakMap<BlueprintNode, ReadonlyMap<string, number>>();

/**
 * Select only the named root branches that can expose a loop binding fact.
 * @param root - Canonical root or current predecessor projection of a branchless layout
 * @param addresses - Ordered reads and targets with any context operator removed
 * @returns Children in the original traversal order, or the whole route list for a broad or ambiguous read
 */
export function selectNamedBindingChildren(
  root: ProjectedField,
  addresses: readonly string[],
): readonly ProjectedField[] {
  const { template, children, equationChildren } = root;
  if (
    equationChildren ||
    !root.isLive ||
    root.strategy !== 'branch' ||
    root.types.length !== 1 ||
    root.types[0] !== 'object' ||
    children.length !== template.childEntries.length
  )
    return equationChildren ?? children;
  let positions = positionsByTemplate.get(template);
  if (!positions) {
    positions = new Map(
      template.childEntries.map(({ name }, position) => [name, position]),
    );
    positionsByTemplate.set(template, positions);
  }
  const matches = new Set<number>();
  for (const address of addresses) {
    const name = readPointerSegment(address, 0);
    const position = typeof name === 'string' ? positions.get(name) : undefined;
    if (position === undefined || children[position]?.source.path[0] !== name)
      return children;
    matches.add(position);
  }
  return [...matches]
    .sort((left, right) => left - right)
    .map((index) => children[index]);
}
