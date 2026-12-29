import { belongsToShape } from '../../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { readSupplierFacts } from '../readSupplierFacts';

/**
 * List the declarations whose types restrict a field: those that give its settings, and after them every other shape of the
 * address with what belongs to it. Such a shape is an alternative that nothing chooses beside another declaration. It applies,
 * so a value has to suit it as well. An alternative that the field states itself belongs to no shape: the field takes the types
 * of all of those.
 * @param selections - The declarations that apply, in total order.
 * @param facets - Those that give settings (`selectFacets`). The first one with a type decides the node, so they come first.
 * @returns The declarations; `facets` itself where there is no other.
 */
export function listTypeSources(
  selections: readonly ContributionInput[],
  facets: readonly ContributionInput[],
): readonly ContributionInput[] {
  const others = selections.filter(
    (input) =>
      !facets.includes(input) &&
      !input.admissionOnly &&
      input.host.climbSteps === 0 &&
      belongsToShape(readSupplierFacts(input)),
  );
  return others.length > 0 ? [...facets, ...others] : facets;
}
