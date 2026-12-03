import type {
  DeclarationKey,
  InstanceId,
  RuleInstance,
} from '../../../types/address';
import type {
  ChargeLedger,
  ChargeRequest,
  LineageCounts,
} from '../../../types/budget';
import type { BudgetFailure } from '../../../types/settlementFailure';
import type { SolvedView } from '../../../types/solvedState';
import { chargeLineageLayer } from '../../../utils/budget/chargeLineageLayer';

/**
 * Charge a complete authored firing set before invoking any of its rules.
 * @param ledger - Spent counts for all lifetimes in the operation.
 * @param planned - Firings in the reaction merge order.
 * @param view - Complete solution whose addresses identify these firings.
 * @param inherited - Birth ancestry retained by lifetimes in this operation.
 * @returns Exhausted occurrences if this set cannot run.
 */
export function chargeLineage(
  ledger: ChargeLedger<InstanceId>,
  planned: readonly RuleInstance[],
  view: SolvedView,
  inherited: ReadonlyMap<InstanceId, LineageCounts>,
): BudgetFailure | undefined {
  const order = new Map<DeclarationKey, number>();
  const requests: ChargeRequest<InstanceId>[] = planned.map((rule) => {
    let ordinal = order.get(rule.declaration);
    if (ordinal === undefined)
      order.set(rule.declaration, (ordinal = order.size));
    return {
      ...rule,
      path: view.fields.get(rule.instance)?.path ?? [],
      inherited: inherited.get(rule.instance),
      order: [ordinal],
    };
  });
  const result = chargeLineageLayer(ledger, requests);
  if (result.kind === 'admitted') return undefined;
  return {
    kind: 'lineage',
    members: result.members.map(({ request, origin }) => ({
      instance: request.instance,
      declaration: request.declaration,
      schemaPath: request.schemaPath,
      ...(origin !== undefined && { origin }),
    })),
  };
}
