import type { DerivedEquation } from '../../../../types/equation';
import type { LoopCharge } from '../../../../types/loopCharge';
import type { ProjectedField } from '../../../../types/projectedField';
import type { LayoutProjectionState } from '../../../../types/projectionState';
import { findProjectedField } from '../../../projection/findProjectedField';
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
 * @param supplyPosition - Current position of an eligible scalar singleton, or zero
 * @returns Whether it substituted the canonical result, and whether all targets can be repaired together
 */
export function replayHeldComponent(
  state: LayoutProjectionState,
  members: readonly DerivedEquation[],
  certificate: HeldComponent,
  root: ProjectedField,
  budget: Map<string, LoopCharge> | undefined,
  carriesHeldSweep: boolean,
  unchangedReads: boolean,
  supplyPosition = 0,
): { batchable: boolean; defersSupply: boolean } | undefined {
  const defersSupply = supplyPosition !== 0 && 'value' in certificate &&
    certificate.supplyRevision === supplyPosition;
  const charges: (readonly unknown[])[] | undefined = budget && [];
  let batchable = true;
  for (let ordinal = 0; ordinal < members.length; ordinal++) {
    const member = members[ordinal];
    const cell = 'value' in certificate ? certificate : certificate.cells[ordinal];
    const charge = unchangedReads || readHeldCertificate(state, member, root, cell);
    if (!charge) return undefined;
    const charged = budget?.get(member.rule.key);
    if (charged && !carriesHeldSweep)
      return undefined;
    const field = unchangedReads ? undefined : findProjectedField(root, member.rule.pointer);
    const value = cell.value.value;
    const scalar = value === null || (typeof value !== 'object' && typeof value !== 'function');
    const canBatch = unchangedReads || (scalar && field?.strategy === 'terminal' && !field.isClosing);
    if (budget && !canBatch) return undefined;
    batchable &&= unchangedReads || canBatch && cell.value.key.inputs.every(
      (input) => input === null || (typeof input !== 'object' && typeof input !== 'function'),
    );
    if (charges) charges.push(charge === true
      ? [true, cell.value.value, cell.value.key.inputs, cell.value.strategy]
      : charge);
  }
  for (let ordinal = 0; ordinal < members.length; ordinal++) {
    const member = members[ordinal];
    const cell = 'value' in certificate ? certificate : certificate.cells[ordinal];
    state.computed.reuse(member.rule.source.slot, cell, defersSupply);
    if (budget && charges && !budget.has(member.rule.key))
      budget.set(member.rule.key, { count: 1, inputs: charges[ordinal] });
  }
  return { batchable, defersSupply };
}
