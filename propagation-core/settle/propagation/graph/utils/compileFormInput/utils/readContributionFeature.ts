import type { ContributionInput } from '../../../../../types/engineContract/formInput';

/**
 * Name the first member of a contribution that the compiled scope (plain forms: objects and scalars with defaults,
 * formulas, presentation flags and required names, every contribution ungated and hosted at its own field) does not
 * carry. The scope is stated by the contract's members, so the name is read from `FormInput` alone.
 * @param contribution - A contribution of an edge.
 * @returns The feature's short name, or undefined when the contribution is inside the scope.
 */
export function readContributionFeature(contribution: ContributionInput): string | undefined {
  const c = contribution;
  if (c.gates.length) return 'gate';
  if (c.host.climbSteps !== 0 || c.host.group !== undefined) return 'addressedControl';
  if (c.role !== 'declaration') return 'overlay';
  if (c.inFragment) return 'fragment';
  if (c.declarationContext !== 'conjunction') return 'declarationContext';
  if (c.admissionOnly) return 'admissionOnly';
  if (c.forbidding) return 'forbidding';
  if (c.strategy === 'terminal') return 'options.terminal';
  if (c.injectTo) return 'controls.injectTo';
  if (c.watch) return 'controls.watch';
  if (c.inactiveValue) return 'controls.inactiveValue';
  if (c.unsetOnInactive !== undefined) return 'controls.unsetOnInactive';
  if (c.resetInteraction !== undefined) return 'controls.resetInteraction';
  if (c.omitEmpty !== undefined) return 'options.omitEmpty';
  if (c.omitTrailingEmpty !== undefined) return 'options.omitTrailingEmpty';
  if (c.propertyOrder) return 'options.propertyOrder';
  if (c.derived?.element) return 'virtualGroup';
  return undefined;
}
