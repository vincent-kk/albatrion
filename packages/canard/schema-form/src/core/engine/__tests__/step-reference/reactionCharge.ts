import { createLineage } from './createLineage';
import { fieldBudgetPath } from './fieldBudgetPath';
import type {
  BudgetLedger,
  ChargeOrigin,
  Field,
  Lineage,
  Member,
} from './types';

/**
 * Propose one charge from the ledger before a layer.
 * @param field - Reacting field or immediate owner of a demanded place.
 * @param declaration - Authored declaration at this occurrence.
 * @param coordinate - Shared budget coordinate for this authored declaration.
 * @param ledger - Operation charges before the layer.
 * @param inherited - Additional ancestry of the effective writes for a demand.
 * @returns Both charge keys and the proposed ancestry.
 */
export function reactionCharge(
  field: Field,
  declaration: number,
  coordinate: number,
  ledger: BudgetLedger,
  inherited?: Lineage,
) {
  const { instance, lineage } = field.slot;
  const key = instance + ':' + coordinate;
  const recorded = ledger.origins?.get(key);
  const own: Lineage = new Map();
  if (recorded) own.origins = new Map([[coordinate, recorded]]);
  const before = createLineage([lineage, inherited, own]);
  const origin: ChargeOrigin = before.origins?.get(coordinate) ?? {
    instance,
    path: field.path,
    address: fieldBudgetPath(field),
    layer: ledger.layer ?? 0,
  };
  const volumeKey = 'volume:' + origin.instance + ':' + coordinate;
  const count = Math.max(ledger.get(key) ?? 0, before.get(coordinate) ?? 0) + 1;
  const member: Member = { path: field.path, instance, declaration };
  const next = createLineage([before], {
    declaration: coordinate,
    count,
    origin,
  });
  return { key, count, volumeKey, origin, member, lineage: next };
}
