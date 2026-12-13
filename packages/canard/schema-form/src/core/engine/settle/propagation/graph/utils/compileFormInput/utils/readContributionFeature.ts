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
  const innerContribution = contribution;
  if ((innerContribution.gates.length || (fixedInjections && innerContribution.authoredGate)) && !directGates) return 'gate';
  if (innerContribution.host.climbSteps !== 0 || innerContribution.host.group !== undefined) return 'addressedControl';
  const structural = selections ? readSelectionGateFeature(innerContribution.gates) : readDirectFeature(innerContribution, referenceFacets);
  if (structural) return structural;
  if (innerContribution.forbidding) return 'forbidding';
  if (innerContribution.strategy === 'terminal') return 'options.terminal';
  if (innerContribution.injectTo && !fixedInjections) return 'controls.injectTo';
  return readContributionOptions(innerContribution, directGates, fixedInjections);
}

/** The first selection vocabulary not carried by a fixed declaration. */
function readDirectFeature(contributionInput: ContributionInput, referenceFacets: boolean): string | undefined {
  if (contributionInput.role !== "declaration" && !referenceFacets) return "overlay";
  if (contributionInput.inFragment) return "fragment";
  if (contributionInput.declarationContext !== "conjunction") return "declarationContext";
  if (contributionInput.admissionOnly) return "admissionOnly";
  return undefined;
}

