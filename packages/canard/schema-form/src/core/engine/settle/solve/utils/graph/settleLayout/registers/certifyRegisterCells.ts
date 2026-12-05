import { PointerOperator, readPointerSegment } from '@/schema-form/helpers/jsonPointer';

import { isPlainValueObject } from '../../../../../utils/readings/isPlainValueObject';
import type { DerivedKey } from '../../../../../types/fieldMemory';
import type { DerivedEquation } from '../../../../types/equation';
import type { LayoutProjectionState } from '../../../../types/projectionState';
import type { ProjectedField } from '../../../../types/projectedField';
import { findProjectedField } from '../../../projection/findProjectedField';
import { observeCompoundValue } from '../../../projection/compoundValue/observeCompoundValue';
import { rememberCompoundValue } from '../../../projection/compoundValue/rememberCompoundValue';
import { samePageBackedValue } from '../../../projection/compoundValue/samePageBackedValue';
import { captureHeldCompoundValue } from '../../../projection/compoundValue/captureHeldCompoundValue';

/**
 * Certify the existing draft results when every member completed successfully.
 * @param state - Current prefix of the draft's formula registers
 * @param members - Completed derived equations in authored order
 * @param readers - Stable reader identities aligned to the fixed layout
 * @param root - Projection showing which source and strategy supplied each result
 */
export function certifyRegisterCells(
  state: LayoutProjectionState,
  members: readonly DerivedEquation[],
  readers: readonly number[],
  root: ProjectedField,
): void {
  const cells = [];
  let hasStableInputs = true;
  let compoundReadAuthority: DerivedKey | true | undefined;
  for (const member of members) {
    const { slot } = member.rule.source;
    const cell = state.computed.readCell(slot);
    if (!cell) return;
    const register = cell.value;
    if (register.key.declaration !== member.rule.expression.schemaPath ||
      register.evaluation?.error || register.evaluation?.refusedValuePath !== undefined)
      return;
    const field = findProjectedField(root, member.rule.pointer);
    const hasStableObservation = field?.strategy === 'terminal' && !field.isClosing &&
      field.transition === undefined && !field.openingLoad &&
      field.source.slot === slot &&
      !field.terminalSource && !field.equationChildren &&
      samePageBackedValue(rememberCompoundValue(field.raw), rememberCompoundValue(register.value)) &&
      register.key.inputs.every((token, ordinal) =>
        isModelRead(token) || (Object.is(token, state.input.context) &&
          readPointerSegment(member.rule.reads[ordinal], 0) === PointerOperator.Context));
    const hasCompoundInput = register.key.inputs.some((token, index) =>
      readPointerSegment(member.rule.reads[index], 0) !== PointerOperator.Context &&
      (Array.isArray(token) || isPlainValueObject(token)));
    const keepsReadingReferences = register.key.inputs.every((token, index) =>
      token === null || (typeof token !== 'object' && typeof token !== 'function') ||
      (Object.is(token, state.input.context) &&
        readPointerSegment(member.rule.reads[index], 0) === PointerOperator.Context));
    const suppliesHeld = !!hasStableObservation && field.source.storage !== undefined &&
      samePageBackedValue(rememberCompoundValue(field.held), register.value) === true;
    const heldValueProof = suppliesHeld ? captureHeldCompoundValue(register.value) : undefined;
    const { value } = register;
    hasStableInputs &&= suppliesHeld && keepsReadingReferences &&
      (value === null || (typeof value !== 'object' && typeof value !== 'function'));
    if (hasStableObservation && (suppliesHeld || register.isFormula) && hasCompoundInput && members.length === 1) {
      const instance = field.source.instance;
      compoundReadAuthority = (instance === undefined ? undefined : state.input.memory.get(instance)?.derivedKey) ?? true;
    }
    cells.push({ cell, heldValueProof });
  }
  for (const [ordinal, { cell, heldValueProof }] of cells.entries()) {
    if (cell.proof !== 0) continue;
    const { slot } = members[ordinal].rule.source;
    const proof = (readers[ordinal] + 1) * (hasStableInputs ? 1 : -1);
    if (state.computed.hasPrivateCell(slot)) {
      cell.proof = proof;
      if (compoundReadAuthority) cell.compoundReadAuthority = compoundReadAuthority;
      if (heldValueProof) cell.heldValueProof = heldValueProof;
    } else state.computed.writeCandidate(slot, {
      ...cell, proof, ...(compoundReadAuthority && { compoundReadAuthority }),
      ...(heldValueProof && { heldValueProof }),
    });
  }
}

/** @param value - Consumed input. @returns Whether a model observation certifies it. */
function isModelRead(value: unknown): boolean {
  return value === null || (typeof value !== 'object' && typeof value !== 'function') ||
    observeCompoundValue.has(value);
}
