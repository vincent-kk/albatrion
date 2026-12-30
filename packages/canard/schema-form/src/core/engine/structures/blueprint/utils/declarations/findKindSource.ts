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
  let first: Declaration | undefined;
  for (const declaration of declarations) {
    const evidence = readKinds(declaration);
    if (evidence === undefined) continue;
    const containers = readContainers(evidence);
    if (containers !== 0 && !evidence.isStated)
      return findStatedOther(declarations, readKinds, containers) ?? declaration;
    if (containers !== 0 && first === undefined) return declaration;
    first ??= declaration;
  }
  return first;
}

/** Read the object and the list among the kinds of a declaration, as a mask. */
const readContainers = ({ names }: KindEvidence): number =>
  foldAllowedTypes(names) & CONTAINER_KIND_MASK;

/** Find the first declaration whose `type` says a container and none of those that a structure implies. */
const findStatedOther = <Declaration>(
  declarations: readonly Declaration[],
  readKinds: (declaration: Declaration) => KindEvidence | undefined,
  implied: number,
): Declaration | undefined =>
  declarations.find((each) => {
    const evidence = readKinds(each);
    const stated = evidence?.isStated ? readContainers(evidence) : 0;
    return stated !== 0 && (stated & implied) === 0;
  });
