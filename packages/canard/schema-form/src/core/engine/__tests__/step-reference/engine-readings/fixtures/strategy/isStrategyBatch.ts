import type { Action } from '../../../../differential-probe/types';
import type { StrategyOperation } from './types';

/**
 * Identify an operation that withholds delivery until all its members commit.
 * @param operation - Replay input at a public boundary.
 * @returns Whether to observe member prefixes before delivering the outer edge.
 */
export function isStrategyBatch(
  operation: StrategyOperation,
): operation is Exclude<StrategyOperation, Action> {
  return 'kind' in operation && operation.kind === 'batch';
}
