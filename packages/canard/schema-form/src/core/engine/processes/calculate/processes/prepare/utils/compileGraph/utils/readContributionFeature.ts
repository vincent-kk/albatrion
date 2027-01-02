import { NODE_STRATEGY_TERMINAL } from '@/schema-form/constants/fieldNodeStrategies';

import { REFUSAL_OPTIONS_TERMINAL } from '../../../constants/compileRefusal';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { readContributionOptions } from './readContributionOptions';

/**
 * Name the first unsupported contribution feature, for both fixed and selected bindings.
 * @param contribution - A contribution of an edge.
 * @param isTerminal - Whether one input edits the address whole, whatever applies there (`isFixedTerminal`).
 * @returns The feature's short name, or undefined when the contribution is inside the scope.
 */
export function readContributionFeature(contribution: ContributionInput, isTerminal: boolean): string | undefined {
  if (contribution.host.climbSteps !== 0 || contribution.host.group !== undefined) return 'addressedControl';
  if (contribution.forbidding) return 'forbidding';
  if (!isTerminal && contribution.strategy === NODE_STRATEGY_TERMINAL) return REFUSAL_OPTIONS_TERMINAL;
  return readContributionOptions(contribution);
}
