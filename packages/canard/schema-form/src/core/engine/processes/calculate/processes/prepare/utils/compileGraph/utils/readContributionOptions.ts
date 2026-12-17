import {
  INACTIVE_VALUE_PROPERTY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import {
  REFUSAL_OPTIONS_OMIT_EMPTY,
  REFUSAL_OPTIONS_OMIT_TRAILING_EMPTY,
  REFUSAL_VIRTUAL_GROUP,
} from '../../../constants/compileRefusal';

/**
 * Read the optional behavior the current compiled class cannot carry.
 * @param contribution - The authored facet under review.
 * @param directGates - Whether literal departure settings are supported.
 * @param fixedInjections - Whether the reaction layout supplies additional projection options.
 * @returns The first unsupported option, if any.
 */
export function readContributionOptions(contribution: ContributionInput, directGates: boolean, fixedInjections: boolean): string | undefined {
  const innerContribution = contribution;
  if (innerContribution.watch) return 'controls.watch';
  if (innerContribution.inactiveValue && (!directGates || !(INACTIVE_VALUE_PROPERTY in innerContribution.inactiveValue))) return 'controls.inactiveValue';
  if (innerContribution.unsetOnInactive !== undefined && (!directGates || typeof innerContribution.unsetOnInactive !== 'boolean')) return 'controls.unsetOnInactive';
  if (innerContribution.resetInteraction !== undefined) return 'controls.resetInteraction';
  if (innerContribution.omitEmpty !== undefined && (!fixedInjections || innerContribution.omitEmpty === false)) return REFUSAL_OPTIONS_OMIT_EMPTY;
  if (innerContribution.omitTrailingEmpty !== undefined && (!fixedInjections || innerContribution.omitTrailingEmpty === false)) return REFUSAL_OPTIONS_OMIT_TRAILING_EMPTY;
  if (innerContribution.propertyOrder) return 'options.propertyOrder';
  if (innerContribution.derived?.element) return REFUSAL_VIRTUAL_GROUP;
  return undefined;
}
