import type { InstanceId, RuleInstance } from '../../../types/address';
import type { LineageCounts } from '../../../types/solve';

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
  rule: RuleInstance,
): LineageCounts {
  const counts = inherited.get(rule.instance);
  const charge = used.get(rule.instance)?.get(rule.declaration);
  if (charge === undefined) return counts ?? new Map();
  return new Map(counts).set(rule.declaration, charge);
}
