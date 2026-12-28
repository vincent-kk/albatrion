import { NODE_STRATEGY_TERMINAL } from '@/schema-form/constants/fieldNodeStrategies';

import {
  REFUSAL_CONTROLS_INJECT,
  REFUSAL_OPTIONS_TERMINAL,
  REFUSAL_UNBOUND_CONDITION,
} from '../../../constants/compileRefusal';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { readContributionOptions } from './readContributionOptions';

/**
 * Name the first unsupported contribution feature, for both fixed and selected bindings.
 * @param contribution - A contribution of an edge.
 * @param directGates - Whether the entire root is being checked for the direct gate class.
 * @param fixedInjections - Whether to allow handlers on the fixed-route pass.
 * @returns The feature's short name, or undefined when the contribution is inside the scope.
 */
export function readContributionFeature(contribution: ContributionInput, directGates: boolean, fixedInjections = false): string | undefined {
  if (contribution.gates.length && !directGates) return REFUSAL_UNBOUND_CONDITION;
  if (contribution.host.climbSteps !== 0 || contribution.host.group !== undefined) return 'addressedControl';
  if (contribution.forbidding) return 'forbidding';
  if (contribution.strategy === NODE_STRATEGY_TERMINAL) return REFUSAL_OPTIONS_TERMINAL;
  if (contribution.inject && !fixedInjections) return REFUSAL_CONTROLS_INJECT;
  return readContributionOptions(contribution);
}
