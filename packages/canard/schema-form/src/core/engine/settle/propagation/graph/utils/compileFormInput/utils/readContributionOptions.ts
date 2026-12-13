import type { ContributionInput } from '../../../../../types/engineContract/formInput';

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
  if (innerContribution.inactiveValue && (!directGates || !('value' in innerContribution.inactiveValue))) return 'controls.inactiveValue';
  if (innerContribution.unsetOnInactive !== undefined && (!directGates || typeof innerContribution.unsetOnInactive !== 'boolean')) return 'controls.unsetOnInactive';
  if (innerContribution.resetInteraction !== undefined) return 'controls.resetInteraction';
  if (innerContribution.omitEmpty !== undefined && (!fixedInjections || innerContribution.omitEmpty === false)) return 'options.omitEmpty';
  if (innerContribution.omitTrailingEmpty !== undefined && (!fixedInjections || innerContribution.omitTrailingEmpty === false)) return 'options.omitTrailingEmpty';
  if (innerContribution.propertyOrder) return 'options.propertyOrder';
  if (innerContribution.derived?.element) return 'virtualGroup';
  return undefined;
}
