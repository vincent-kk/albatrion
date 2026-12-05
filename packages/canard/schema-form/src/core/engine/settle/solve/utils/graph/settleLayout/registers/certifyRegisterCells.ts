import { PointerOperator, readPointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { DerivedEquation } from '../../../../types/equation';
import type { LayoutProjectionState } from '../../../../types/projectionState';
import type { ProjectedField } from '../../../../types/projectedField';
import { findProjectedField } from '../../../projection/findProjectedField';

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
  let hasStableScalars = true;
  for (const member of members) {
    const { slot } = member.rule.source;
    const cell = state.computed.readCell(slot);
    if (!cell) return;
    const register = cell.value;
    if (register.key.declaration !== member.rule.expression.schemaPath ||
      register.evaluation?.error || register.evaluation?.refusedValuePath !== undefined)
      return;
    if (hasStableScalars) {
      const field = findProjectedField(root, member.rule.pointer);
      hasStableScalars = field?.strategy === 'terminal' && !field.isClosing &&
        field.transition === undefined && !field.openingLoad &&
        field.source.slot === slot && field.source.storage === 'whole' &&
        !field.terminalSource && !field.equationChildren &&
        Object.is(field.held, register.value) && Object.is(field.raw, register.value) &&
        isScalar(register.value) && register.key.inputs.every((token, ordinal) =>
          isScalar(token) || (Object.is(token, state.input.context) &&
            readPointerSegment(member.rule.reads[ordinal], 0) === PointerOperator.Context));
    }
    cells.push(cell);
  }
  for (const [ordinal, cell] of cells.entries()) {
    if (cell.proof !== 0) continue;
    const { slot } = members[ordinal].rule.source;
    const proof = (readers[ordinal] + 1) * (hasStableScalars ? 1 : -1);
    if (state.computed.hasPrivateCell(slot)) cell.proof = proof;
    else state.computed.writeCandidate(slot, { ...cell, proof });
  }
}

/** A scalar input retains its identity without observing a compound version. */
function isScalar(value: unknown): boolean {
  return value === null || (typeof value !== 'object' && typeof value !== 'function');
}
