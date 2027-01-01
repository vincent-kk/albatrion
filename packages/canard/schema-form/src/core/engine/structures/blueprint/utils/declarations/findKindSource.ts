import {
  CONTAINER_KIND_MASK,
  SCALAR_KIND_MASK,
  foldAllowedTypes,
} from '../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { isNullOnlyType } from '../../../../foundations/utils/nodeIdentity/isNullOnlyType';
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
 * implied kinds away at the construction. It narrows the value while it applies, and the container is hidden then
 * (`findStandingNode`). What a declaration only implies gives way to a `type` of other kinds, because the value has none of its own while that
 * applies. Null alone has no input, so a declaration of it decides only where no other one has kinds.
 * @param declarations - The declarations that apply and give the field settings, in total order.
 * @param readKinds - Reads what one says; undefined for one without kinds.
 * @returns The declaration, or undefined when none has kinds.
 */
export function findKindSource<Declaration>(
  declarations: readonly Declaration[],
  readKinds: (declaration: Declaration) => KindEvidence | undefined,
): Declaration | undefined {
  if (declarations.length === 1)
    return readKinds(declarations[0]) && declarations[0];
  const findStatedOther = (implied: number, kinds: number) =>
    declarations.find((each) => {
      const evidence = readKinds(each);
      if (!evidence?.isStated) return false;
      const stated = foldAllowedTypes(evidence.names) & kinds;
      return stated !== 0 && (stated & implied) === 0;
    });
  let first: Declaration | undefined;
  let nullOnly: Declaration | undefined;
  let implied = 0;
  for (const declaration of declarations) {
    const evidence = readKinds(declaration);
    if (evidence === undefined) continue;
    const mask = foldAllowedTypes(evidence.names);
    const containers = mask & CONTAINER_KIND_MASK;
    if (containers !== 0 && !evidence.isStated)
      return findStatedOther(containers, CONTAINER_KIND_MASK) ?? declaration;
    if (containers !== 0 && first === undefined) return declaration;
    if (first !== undefined) continue;
    if (isNullOnlyType(evidence.names)) {
      nullOnly ??= declaration;
      continue;
    }
    first = declaration;
    if (!evidence.isStated) implied = mask & SCALAR_KIND_MASK;
  }
  return implied === 0
    ? (first ?? nullOnly)
    : (findStatedOther(implied, SCALAR_KIND_MASK) ?? first);
}
