import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { REFUSAL_VIRTUAL_GROUP } from '../../../constants/compileRefusal';

/**
 * Read the optional behavior the current compiled class cannot carry.
 * @param contribution - The authored facet under review.
 * @returns The first unsupported option, if any.
 */
export function readContributionOptions(contribution: ContributionInput): string | undefined {
  const innerContribution = contribution;
  if (innerContribution.resetInteraction !== undefined) return 'controls.resetInteraction';
  if (innerContribution.shouldUnsetHost) return 'controls.unsetValue';
  if (innerContribution.propertyOrder) return 'options.propertyOrder';
  if (innerContribution.derived?.element) return REFUSAL_VIRTUAL_GROUP;
  return undefined;
}
