import type { InstanceId, RuleInstance } from '../../../types/address';
import type { ChargeLedger } from '../../../types/budget';
import type { BudgetFailure } from '../../../types/settlementFailure';
import { chargeLineageLayer } from '../../../utils/budget/chargeLineageLayer';

/**
 * Charge a planned firing set atomically before anyone invokes the firings.
 * @param ledger - Inherited and spent counts for the operation's lifetimes
 * @param planned - All planned calls or declaration-demanded creations
 * @returns Exhausted occurrences if this set cannot run
 */
export function chargeLineage(
  ledger: ChargeLedger<InstanceId>,
  planned: readonly RuleInstance[],
): BudgetFailure | undefined {
  const result = chargeLineageLayer(
    ledger,
    planned,
    (left, right) => left - right,
  );
  if (result.kind === 'admitted') return undefined;
  return {
    kind: 'lineage',
    members: result.members.map(({ request, origin }) => ({
      ...request,
      ...(origin !== undefined && { origin }),
    })),
  };
}
