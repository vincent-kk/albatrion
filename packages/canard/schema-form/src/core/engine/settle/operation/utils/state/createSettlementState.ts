import type { Blueprint } from '../../../../blueprint';
import type { SettlementState } from '../../../types/settlementState';
import type { SolveInput } from '../../../types/solve';

/**
 * Capture semantic configuration at root construction.
 * @param blueprint - Analysis of the authored form and its effective providers
 * @param options - Form-level semantic defaults and the pure condition evaluator
 * @returns Empty store and successful baseline for the first operation
 */
export function createSettlementState(
  blueprint: Blueprint,
  options: Pick<
    SettlementState,
    'disableAutomaticWrites' | 'unsetOnInactive'
  > & { readonly predicate?: SolveInput['predicate'] },
): SettlementState {
  const context = {};
  return {
    ...options,
    blueprint,
    context,
    resolvers: [],
    declarationOrder: blueprint.fragments.map(({ schemaPath }) => schemaPath),
    loadSnapshot: undefined,
    sources: new Map(),
    memory: new Map(),
    baseline: { fields: new Map(), context, output: undefined },
    nextInstance: 0,
    retired: new Map(),
  };
}
