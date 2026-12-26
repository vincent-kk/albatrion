import {
  NODE_STRATEGY_BRANCH,
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';

import type { NodeStrategy } from '../../types/strategy';

/**
 * Reduce the selected statements of a row that supports both strategies.
 * @param facets - Selected contributions capable of stating a strategy
 * @returns Branch if any statement vetoes terminal or no statement requests it
 */
export function readStrategyVote(
  facets: readonly { readonly strategyVote?: NodeStrategy }[],
): NodeStrategy {
  let hasTerminalVote = false;
  for (const { strategyVote } of facets) {
    if (strategyVote === NODE_STRATEGY_BRANCH) return NODE_STRATEGY_BRANCH;
    if (strategyVote === NODE_STRATEGY_TERMINAL) hasTerminalVote = true;
  }
  return hasTerminalVote ? NODE_STRATEGY_TERMINAL : NODE_STRATEGY_BRANCH;
}
