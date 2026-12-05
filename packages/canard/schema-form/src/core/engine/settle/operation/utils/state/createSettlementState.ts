import type { Blueprint } from '../../../../blueprint';
import type { SettlementState } from '../../../types/settlementState';
import type { SolveInput } from '../../../types/solve';

/**
 * Capture semantic configuration at root construction.
 * @param blueprint - Analysis of the authored form and its effective providers
 * @param options - Form-level semantic defaults, the pure condition evaluator, the
 * caller context the first operation starts from (empty when absent) and the configured load snapshot a
 * subtree reset reads until a load replaces it (absent when none is configured)
 * @returns Empty store and successful baseline for the first operation
 */
export function createSettlementState(
  blueprint: Blueprint,
  {
    context: callerContext,
    loadSnapshot,
    ...options
  }: Pick<SettlementState, 'disableAutomaticWrites' | 'unsetOnInactive'> & {
    readonly predicate?: SolveInput['predicate'];
    readonly context?: SettlementState['context'];
    readonly loadSnapshot?: SettlementState['loadSnapshot'];
  },
): SettlementState {
  const context = {};
  return {
    ...options,
    blueprint,
    context: callerContext ?? context,
    resolvers: [],
    declarationOrder: blueprint.fragments.map(({ schemaPath }) => schemaPath),
    loadSnapshot,
    sources: new Map(),
    memory: new Map(),
    baseline: { fields: new Map(), context, output: undefined },
    nextInstance: 0,
    retired: new Map(),
  };
}
