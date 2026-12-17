import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import {
  REFUSAL_CONTROLS_INJECT_TO,
  REFUSAL_GATE,
  REFUSAL_OPTIONS_TERMINAL,
} from '../../../constants/compileRefusal';
import { readSelectionGateFeature } from './readSelectionGateFeature';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { readContributionOptions } from './readContributionOptions';

/**
 * Name the first member of a contribution that the compiled scope (plain forms: objects and scalars with defaults,
 * formulas, presentation flags and required names, every contribution ungated and hosted at its own field) does not
 * carry. The scope is stated by the contract's members, so the name is read from `GraphInput` alone.
 * @param contribution - A contribution of an edge.
 * @param directGates - Whether the entire root is being checked for the direct gate class.
 * @param selections - Whether this address has conditional candidate facets.
 * @param fixedInjections - Whether to allow handlers on the fixed-route pass.
 * @param referenceFacets - Whether this binding carries the conjunction of a reference holder and referent.
 * @returns The feature's short name, or undefined when the contribution is inside the scope.
 */
export function readContributionFeature(contribution: ContributionInput, directGates: boolean, fixedInjections = false, referenceFacets = false, selections = false): string | undefined {
  const innerContribution = contribution;
  if ((innerContribution.gates.length || (fixedInjections && innerContribution.authoredGate)) && !directGates) return REFUSAL_GATE;
  if (innerContribution.host.climbSteps !== 0 || innerContribution.host.group !== undefined) return 'addressedControl';
  const structural = selections ? readSelectionGateFeature(innerContribution.gates) : readDirectFeature(innerContribution, referenceFacets);
  if (structural) return structural;
  if (innerContribution.forbidding) return 'forbidding';
  if (innerContribution.strategy === NODE_STRATEGY_TERMINAL) return REFUSAL_OPTIONS_TERMINAL;
  if (innerContribution.injectTo && !fixedInjections) return REFUSAL_CONTROLS_INJECT_TO;
  return readContributionOptions(innerContribution, directGates, fixedInjections);
}

/** The first selection vocabulary not carried by a fixed declaration. */
function readDirectFeature(contributionInput: ContributionInput, referenceFacets: boolean): string | undefined {
  if (contributionInput.role !== DECLARATION_ROLE_DECLARATION && !referenceFacets) return "overlay";
  if (contributionInput.inFragment) return "fragment";
  if (contributionInput.declarationContext !== DECLARATION_CONTEXT_CONJUNCTION) return "declarationContext";
  if (contributionInput.admissionOnly) return "admissionOnly";
  return undefined;
}

