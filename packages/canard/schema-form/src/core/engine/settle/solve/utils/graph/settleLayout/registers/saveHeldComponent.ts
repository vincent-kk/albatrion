import type { DerivedResult } from '../../../../types/derivedResult';
import type { DerivedEquation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';
import { findProjectedField } from '../../../projection/findProjectedField';
import type { LayoutRegisters, RegisterCell } from './LayoutRegisters';
import type { HeldComponent } from './heldComponent';

/**
 * Prepare cells a later Solve can verify against its canonical starting readings.
 * @param members - Successfully completed component in authored order
 * @param table - Physical formula registers at the completion boundary
 * @param root - Complete projection supplying the held source and its ownership
 * @returns A candidate for future held execution
 */
export function saveHeldComponent(
  members: readonly DerivedEquation[],
  table: LayoutRegisters<DerivedResult>,
  root: ProjectedField,
): HeldComponent | undefined {
  const cells = new Array<RegisterCell<DerivedResult>>(members.length);
  let hasStableScalars = true;
  for (const [ordinal, member] of members.entries()) {
    const slot = member.rule.source.slot;
    const cell = table.readCell(slot);
    if (!cell) return undefined;
    const register = cell.value;
    if (register.key.declaration !== member.rule.expression.schemaPath ||
      register.evaluation?.error || register.evaluation?.refusedValuePath !== undefined)
      return undefined;
    if (hasStableScalars) {
      const field = findProjectedField(root, member.rule.pointer);
      hasStableScalars = field?.strategy === 'terminal' && !field.isClosing &&
        field.transition === undefined && !field.openingLoad &&
        field.source.slot === slot && Object.is(field.held, register.value) &&
        isScalar(register.value) && register.key.inputs.every(isScalar);
    }
    cells[ordinal] =
      !register.isFormula && !register.isInitialHold && !register.evaluation
        ? cell
        : { value: { key: register.key, strategy: register.strategy, value: register.value, isFormula: false } };
  }
  return cells.length === 1
    ? { value: cells[0].value, hasStableScalars }
    : { cells, hasStableScalars };
}

/** Whether a read can be carried without retaining a compound projection. */
function isScalar(value: unknown): boolean {
  return value === null || (typeof value !== 'object' && typeof value !== 'function');
}
