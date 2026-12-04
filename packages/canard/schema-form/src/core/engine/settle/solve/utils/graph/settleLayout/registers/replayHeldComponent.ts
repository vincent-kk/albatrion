import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { Equation } from '../../../../types/equation';
import type { LoopCharge } from '../../../../types/loopCharge';
import type { ProjectedField } from '../../../../types/projectedField';
import type { ProjectionState } from '../../../../types/projectionState';
import { findProjectedField } from '../../../projection/findProjectedField';
import { LayoutRegisters } from './LayoutRegisters';
import type { HeldComponent } from './heldComponent';
import { readHeldCertificate } from './readHeldCertificate';

/**
 * Install an already successful component and its canonical held-loop charges.
 * @param state - Active register version and inputs
 * @param members - Current ordered occurrences
 * @param certificate - Current matching bindings from an earlier completed Solve
 * @param root - Projection after completed predecessors
 * @param budget - Per-Solve charge ledger, present for a looping component
 * @param carriesHeldSweep - Every charge in the prior layout belonged to an entirely held sweep
 * @param unchangedReads - Journal proof for scalar reads outside the reached cone
 * @returns Whether it substituted the canonical result, and whether all targets can be repaired together
 */
export function replayHeldComponent(
  state: ProjectionState,
  members: readonly Equation[],
  certificate: HeldComponent,
  root: ProjectedField,
  budget: Map<string, LoopCharge> | undefined,
  carriesHeldSweep: boolean,
  unchangedReads: boolean,
): { batchable: boolean } | undefined {
  if (!(state.computed instanceof LayoutRegisters)) return undefined;
  const cells = 'value' in certificate.cells ? [certificate.cells] : certificate.cells;
  const charges: (readonly unknown[])[] = [];
  let batchable = true;
  for (const [ordinal, member] of members.entries()) {
    if (member.kind !== 'derived') return undefined;
    const cell = cells[ordinal];
    const charge = unchangedReads
      ? [true, cell.value.value, cell.value.key.inputs, cell.value.strategy]
      : readHeldCertificate(state, member, root, cell);
    if (!charge) return undefined;
    const charged = budget?.get(member.rule.key);
    if (charged && (!carriesHeldSweep || !sameModelValue(charged.inputs, charge)))
      return undefined;
    const field = unchangedReads ? undefined : findProjectedField(root, member.rule.pointer);
    const value = cell.value.value;
    const scalar = value === null || (typeof value !== 'object' && typeof value !== 'function');
    const canBatch = unchangedReads || (scalar && field?.strategy === 'terminal' && !field.isClosing);
    if (budget && !canBatch) return undefined;
    batchable &&= canBatch && cell.value.key.inputs.every(
      (input) => input === null || (typeof input !== 'object' && typeof input !== 'function'),
    );
    charges.push(charge);
  }
  for (const [ordinal, member] of members.entries()) {
    if (member.kind === 'derived') {
      state.computed.reuse(member.rule.source.slot, cells[ordinal]);
      if (budget && !budget.has(member.rule.key))
        budget.set(member.rule.key, { count: 1, inputs: charges[ordinal] });
    }
  }
  return { batchable };
}
