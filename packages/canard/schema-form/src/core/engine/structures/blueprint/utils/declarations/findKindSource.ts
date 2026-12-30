import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { SchemaTypeName } from '../../types/schema';

/** What a declaration says about the kind of its field. */
interface KindEvidence {
  /** The kinds it states or implies. */
  readonly names: readonly SchemaTypeName[];
  /** Whether it writes them as a `type`. */
  readonly isStated: boolean;
}

/**
 * Find the declaration that decides the node of a field: the first one with kinds, but an object or a list that a structure
 * implies goes before a scalar type. Such a type comes from a piece with a condition, because one that always applies takes the
 * implied kinds away at the construction. It narrows the value while it applies, and a node changed for it would lose the
 * children's values. A `type` that says the other container is no such type: the value is of that kind, so the children are too.
 * @param declarations - The declarations that apply and give the field settings, in total order.
 * @param readKinds - Reads what one says; undefined for one without kinds.
 * @returns The declaration, or undefined when none has kinds.
 */
export function findKindSource<Declaration>(
  declarations: readonly Declaration[],
  readKinds: (declaration: Declaration) => KindEvidence | undefined,
): Declaration | undefined {
  /** Read the containers among the kinds that a declaration states, or among those that it implies. */
  const readContainers = (each: Declaration, isStated: boolean): number => {
    const evidence = readKinds(each);
    return evidence?.isStated === isStated
      ? foldAllowedTypes(evidence.names) & CONTAINER_KIND_MASK
      : 0;
  };
  const first = declarations.find((each) => readKinds(each) !== undefined);
  if (first === undefined || readContainers(first, true)) return first;
  const implied = declarations.find((each) => readContainers(each, false));
  if (implied === undefined) return first;
  const kinds = readContainers(implied, false);
  const other = declarations.find((each) => {
    const stated = readContainers(each, true);
    return stated !== 0 && (stated & kinds) === 0;
  });
  return other ?? implied;
}
