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
    if (strategyVote === 'branch') return 'branch';
    if (strategyVote === 'terminal') hasTerminalVote = true;
  }
  return hasTerminalVote ? 'terminal' : 'branch';
}
