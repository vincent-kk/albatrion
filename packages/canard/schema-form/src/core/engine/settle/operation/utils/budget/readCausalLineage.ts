import type { InstanceId, RuleInstance } from '../../../types/address';
import type { LineageCounts } from '../../../types/budget';
import { createLineage } from '../../../utils/budget/createLineage';

/**
 * Read the ancestry transmitted by a firing that supplies an effective write.
 * @param used - Admitted own counts by lifetime and declaration.
 * @param inherited - Ancestry of the firing lifetime's creators.
 * @param rule - Occurrence whose write transmits ancestry.
 * @returns The birth ancestry and this declaration's admitted charge.
 */
export function readCausalLineage(
  used: ReadonlyMap<InstanceId, LineageCounts>,
  inherited: ReadonlyMap<InstanceId, LineageCounts>,
  rule: RuleInstance,
): LineageCounts {
  const counts = inherited.get(rule.instance);
  const spent = used.get(rule.instance);
  const count = spent?.get(rule.declaration);
  const origin = spent?.origins?.get(rule.declaration);
  return createLineage(
    [counts],
    count === undefined || !origin
      ? undefined
      : { declaration: rule.declaration, count, origin },
  );
}
