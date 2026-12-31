import type { FieldNodeRecord } from '../../../../../structures/record';
import { isWithinPaths } from '../isWithinPaths';

/**
 * List the nodes above a validated scope that an earlier validation covered. Such a node shows an issue of a place in the scope when the
 * node at that place is edited as one value and refuses a key, so the verdict of the scope is its verdict too.
 * @param scopes - The records of the request.
 * @param inScope - Whether the request covers a node.
 * @param validated - All places that validations covered.
 */
export const listJudgedAncestors = <Self extends FieldNodeRecord<Self>>(
  scopes: readonly Self[],
  inScope: (node: Self) => boolean,
  validated: ReadonlySet<string>,
): ReadonlySet<Self> => {
  const ancestors = new Set<Self>();
  for (const scope of scopes)
    for (let node = scope.__parent__; node; node = node.__parent__)
      if (!inScope(node) && isWithinPaths(node.path, validated))
        ancestors.add(node);
  return ancestors;
};
