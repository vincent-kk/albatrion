import { isShape } from '../../../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import { readSupplierFacts } from '../../readSupplierFacts';

/**
 * List what the shapes of a field offer with their own alternatives, each as one declaration with all of those types. A piece
 * that a condition chooses inside the shape decides instead while it applies.
 * @param selections - The declarations that apply, in total order.
 * @returns A copy of each such shape, with the types.
 */
export function listOfferedTypes(
  selections: readonly ContributionInput[],
): readonly ContributionInput[] {
  const offers = selections.filter(
    ({ alternatives, host }) => alternatives !== undefined && host.climbSteps === 0,
  );
  return offers
    .filter(
      (shape) =>
        isShape(readSupplierFacts(shape)) &&
        !offers.some((other) => other !== shape && other.alternatives === shape.alternatives),
    )
    .map((shape) => ({ ...shape, kinds: { names: shape.alternatives!, explicit: true } }));
}
