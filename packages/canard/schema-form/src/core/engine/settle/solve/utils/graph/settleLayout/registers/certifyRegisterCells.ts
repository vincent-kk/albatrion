import type { DerivedEquation } from '../../../../types/equation';
import type { LayoutProjectionState } from '../../../../types/projectionState';
import type { ProjectedField } from '../../../../types/projectedField';
import { findProjectedField } from '../../../projection/findProjectedField';
import { isScalarCellForm } from './isScalarCellForm';

/**
 * Certify the existing draft results when every member completed successfully; the proof's sign
 * stores whether every member's cell is in the scalar form (`isScalarCellForm`).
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
    hasStableScalars &&= isScalarCellForm(
      member, register, findProjectedField(root, member.rule.pointer), state.input.context,
    );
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

