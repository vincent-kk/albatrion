import { belongsToShape } from '../../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { readSupplierFacts } from '../../../../../../structures/contract/utils/declarations/readSupplierFacts';
import { isOnlyWithin } from './isOnlyWithin';
import type { OpenPlaces } from './readWithin';

/**
 * List the declarations whose types restrict a field: those that give its settings, and after them every other shape of the
 * address with what belongs to it. Such a shape is an alternative that nothing chooses beside another declaration. It applies,
 * so a value has to suit it as well. The type of a piece inside an open alternative is not among them: it narrows that one.
 * @param selections - The declarations that apply, in total order.
 * @param facets - Those that give settings (`selectFacets`). The first one with a type decides the node, so they come first.
 * @param places - The open alternatives around the pieces by their open ways.
 * @returns The declarations.
 */
export function listTypeSources(
  selections: readonly ContributionInput[],
  facets: readonly ContributionInput[],
  places?: OpenPlaces,
): readonly ContributionInput[] {
  if (facets.length === selections.length)
    return facets.filter((input) => !isOnlyWithin(input, places));
  const given = new Set(facets);
  const others = selections.filter(
    (input) =>
      !given.has(input) &&
      !input.admissionOnly &&
      input.host.climbSteps === 0 &&
      belongsToShape(readSupplierFacts(input)),
  );
  return [...facets, ...others].filter((input) => !isOnlyWithin(input, places));
}
