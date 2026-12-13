import type { ContributionInput } from '../../../../../types/engineContract/formInput';

/**
 * Read the optional behavior the current compiled class cannot carry.
 * @param contribution - The authored facet under review.
 * @param directGates - Whether literal departure settings are supported.
 * @param fixedInjections - Whether the reaction layout supplies additional projection options.
 * @returns The first unsupported option, if any.
 */
export function readContributionOptions(contribution: ContributionInput, directGates: boolean, fixedInjections: boolean): string | undefined {
  const c = contribution;
  if (c.watch) return 'controls.watch';
  if (c.inactiveValue && (!directGates || !('value' in c.inactiveValue))) return 'controls.inactiveValue';
  if (c.unsetOnInactive !== undefined && (!directGates || typeof c.unsetOnInactive !== 'boolean')) return 'controls.unsetOnInactive';
  if (c.resetInteraction !== undefined) return 'controls.resetInteraction';
  if (c.omitEmpty !== undefined && (!fixedInjections || c.omitEmpty === false)) return 'options.omitEmpty';
  if (c.omitTrailingEmpty !== undefined && (!fixedInjections || c.omitTrailingEmpty === false)) return 'options.omitTrailingEmpty';
  if (c.propertyOrder) return 'options.propertyOrder';
  if (c.derived?.element) return 'virtualGroup';
  return undefined;
}
