import { sameModelValue } from '../../../../../../utils/readings/sameModelValue';
import type { LoopCharge } from '../../../../../types/loopCharge';
import type { ProjectedField } from '../../../../../types/projectedField';
import type { LayoutProjectionState } from '../../../../../types/projectionState';
import { repairProjection } from '../../../../projection/repairProjection';
import type { RegisterEvidence } from '../readCheckpointComponent';
import { readHeldMember } from './readHeldMember';

/**
 * Check the current sweep in authored order and stage its gate cells.
 * @param state - Current prefix with a gate sweep journal already open
 * @param evidence - Successful predecessor cells in member order
 * @param root - Projection before any member has run
 * @param budget - Charges already spent in this Solve
 * @param carriesHeldSweep - Whether an existing charge came from a held sweep
 * @param beforeProjectionChange - Observe the sweep's start before its first decision changes
 * @returns Canonical projection and charge tuples when the staged sweep is stable
 */
export function readHeldSweep(
  state: LayoutProjectionState,
  evidence: readonly RegisterEvidence[],
  root: ProjectedField,
  budget: ReadonlyMap<string, LoopCharge>,
  carriesHeldSweep: boolean,
  beforeProjectionChange: () => void,
): { root: ProjectedField; charges: readonly (readonly unknown[])[] } | undefined {
  let projected = root;
  const charges: (readonly unknown[])[] = [];
  for (const register of evidence) {
    const { member } = register;
    const { key } = member.rule;
    const charged = budget.get(key);
    if (charged && !carriesHeldSweep) return undefined;
    const charge = readHeldMember(state, register, projected);
    if (!charge || (charged && !sameModelValue(charge, charged.inputs))) return undefined;
    charges.push(charge);
    if (register.kind !== 'gate' || state.decisions.get(key) === register.cell.value)
      continue;
    if (projected === root) beforeProjectionChange();
    state.decisions.reuse(key, register.cell, false);
    projected = repairProjection(state, projected, {
      targets: register.member.targets,
      decision: key,
      ...(!register.member.hasUnlistedProjectionTargets &&
        { hasCompleteDecisionTargets: true }),
    });
  }
  if (projected !== root)
    for (const [ordinal, register] of evidence.entries()) {
      const charge = readHeldMember(state, register, projected);
      if (!charge || !sameModelValue(charges[ordinal], charge)) return undefined;
    }
  return { root: projected, charges };
}
