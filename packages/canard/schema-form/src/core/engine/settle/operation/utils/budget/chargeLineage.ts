import type { InstanceId, RuleInstance } from '../../../types/address';
import type { BudgetFailure } from '../../../types/settlementFailure';
import type { LineageCounts } from '../../../types/solve';
import { SETTLEMENT_BUDGET } from '../../../utils/budget/settlementBudget';

/** Repetition allowed for a single authored declaration along one lineage. */
const LINEAGE_LIMIT = SETTLEMENT_BUDGET;

/**
 * Charge a planned firing set atomically before anyone invokes the firings.
 * @param lineage - Inherited and spent counts for the operation's lifetimes
 * @param planned - All planned calls or declaration-demanded creations
 * @returns Exhausted occurrences if this set cannot run
 */
export function chargeLineage(
  lineage: Map<InstanceId, LineageCounts>,
  planned: readonly RuleInstance[],
): BudgetFailure | undefined {
  const exhausted: RuleInstance[] = [];
  const charges = new Map<InstanceId, Map<string, number>>();
  for (const rule of planned) {
    let counts = charges.get(rule.instance);
    if (!counts) {
      counts = new Map(lineage.get(rule.instance));
      charges.set(rule.instance, counts);
    }
    const count = (counts.get(rule.declaration) ?? 0) + 1;
    if (count > LINEAGE_LIMIT) exhausted.push(rule);
    counts.set(rule.declaration, count);
  }
  if (exhausted.length > 0) return { kind: 'lineage', members: exhausted };
  for (const [instance, counts] of charges) lineage.set(instance, counts);
  return undefined;
}
