import type { InstanceId, RuleInstance } from '../../../types/address';
import type { AdmittedCharge, MutableLineage } from '../../../types/budget';
import type { LineageCounts } from '../../../types/solve';
import { mergeLineageCounts } from '../../../utils/budget/mergeLineageCounts';

/**
 * Read the lineage transmitted by this declaration's effective write or shape demand.
 * @param used - Effective spent counts by lifetime and declaration
 * @param inherited - Counts acquired when the lifetime was created
 * @param rule - Occurrence whose causal ancestry is being transferred
 * @returns The inherited counts and this declaration's charge
 */
export function readCausalLineage(
  used: ReadonlyMap<InstanceId, LineageCounts>,
  inherited: ReadonlyMap<InstanceId, LineageCounts>,
  rule: RuleInstance & { readonly charge?: AdmittedCharge<InstanceId> },
): LineageCounts {
  const counts = inherited.get(rule.instance);
  const spent = used.get(rule.instance);
  const charge = rule.charge?.count ?? spent?.get(rule.declaration);
  if (charge === undefined) return counts ?? new Map();
  const next: MutableLineage<InstanceId> = new Map();
  mergeLineageCounts(next, counts, (left, right) => left - right);
  next.set(rule.declaration, charge);
  const origin = rule.charge?.origin ?? spent?.origins?.get(rule.declaration);
  if (origin !== undefined)
    (next.origins ??= new Map()).set(rule.declaration, origin);
  return next;
}
