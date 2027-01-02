import { intersectAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import type {
  ContributionInput,
  Kind,
} from '../../../../../structures/contract/types/graphInput';
import type { SolvedKinds } from '../../../types/fieldKinds';

/**
 * Intersect the types that declarations state. What a structure or a literal implies restricts no value, so it narrows
 * nothing: it only gives the field a kind where no type is stated.
 * @param facets - The contributions whose types count, the one that decides the node first.
 * @param staticKinds - The shape's kinds, used when none of them has kinds.
 * @returns The kinds, whether they restrict the value, and the conflicting contribution, if any.
 */
export function solveKinds(
  facets: readonly ContributionInput[],
  staticKinds: readonly Kind[],
): SolvedKinds {
  let implied: readonly Kind[] | undefined;
  let first: readonly Kind[] | undefined;
  let stated: readonly Kind[] | undefined;
  for (const facet of facets) {
    if (facet.forbidding) return { kinds: staticKinds, isStated: true };
    const kinds = facet.kinds;
    if (kinds === undefined) continue;
    if (!kinds.explicit) {
      implied ??= kinds.names;
      continue;
    }
    const met = intersectAllowedTypes(stated, kinds.names)!;
    if (met.length === 0)
      return { kinds: first ?? staticKinds, isStated: true, conflict: facet };
    first ??= met;
    stated = met;
  }
  return {
    kinds: stated ?? implied ?? staticKinds,
    isStated: stated !== undefined,
  };
}
