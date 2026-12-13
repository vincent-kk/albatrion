import { readSelectionGateFeature } from './readSelectionGateFeature';
import type { ContributionInput } from '../../../../../types/engineContract/formInput';
import { readContributionOptions } from './readContributionOptions';

/**
 * Name the first member of a contribution that the compiled scope (plain forms: objects and scalars with defaults,
 * formulas, presentation flags and required names, every contribution ungated and hosted at its own field) does not
 * carry. The scope is stated by the contract's members, so the name is read from `FormInput` alone.
 * @param contribution - A contribution of an edge.
 * @param directGates - Whether the entire root is being checked for the direct gate class.
 * @param selections - Whether this address has conditional candidate facets.
 * @param fixedInjections - Whether to allow handlers on the fixed-route pass.
 * @param referenceFacets - Whether this binding carries the conjunction of a reference holder and referent.
 * @returns The feature's short name, or undefined when the contribution is inside the scope.
 */
export function readContributionFeature(contribution: ContributionInput, directGates: boolean, fixedInjections = false, referenceFacets = false, selections = false): string | undefined {
  const c = contribution;
  if ((c.gates.length || (fixedInjections && c.authoredGate)) && !directGates) return 'gate';
  if (c.host.climbSteps !== 0 || c.host.group !== undefined) return 'addressedControl';
  const structural = selections ? readSelectionGateFeature(c.gates) : readDirectFeature(c, referenceFacets);
  if (structural) return structural;
  if (c.forbidding) return 'forbidding';
  if (c.strategy === 'terminal') return 'options.terminal';
  if (c.injectTo && !fixedInjections) return 'controls.injectTo';
  return readContributionOptions(c, directGates, fixedInjections);
}

/** The first selection vocabulary not carried by a fixed declaration. */
function readDirectFeature(c: ContributionInput, referenceFacets: boolean): string | undefined {
  if (c.role !== "declaration" && !referenceFacets) return "overlay";
  if (c.inFragment) return "fragment";
  if (c.declarationContext !== "conjunction") return "declarationContext";
  if (c.admissionOnly) return "admissionOnly";
  return undefined;
}

