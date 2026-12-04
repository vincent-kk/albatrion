import type { DerivedResult } from '../../../../types/derivedResult';
import type { Equation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';
import type { RegisterTable } from '../../../../types/registerTable';
import { findProjectedField } from '../../../projection/findProjectedField';
import { LayoutRegisters } from './LayoutRegisters';
import type { RegisterCell } from './LayoutRegisters';
import type { HeldComponent } from './heldComponent';

/**
 * Prepare cells a later Solve can verify against its canonical starting readings.
 * @param members - Successfully completed component in authored order
 * @param table - Physical formula registers at the completion boundary
 * @param bindings - The component's ordered occurrence and predecessor evidence
 * @param root - Complete projection supplying the held source and its ownership
 * @returns A candidate for future held execution
 */
export function saveHeldComponent(
  members: readonly Equation[],
  table: RegisterTable<DerivedResult>,
  bindings: readonly unknown[],
  root: ProjectedField,
): HeldComponent | undefined {
  const cells: RegisterCell<DerivedResult>[] = [];
  let hasStableScalars = true;
  for (const member of members) {
    if (member.kind !== 'derived') return undefined;
    const slot = member.rule.source.slot;
    const register = table.get(slot);
    if (!register || register.key.declaration !== member.rule.expression.schemaPath ||
      register.evaluation?.error || register.evaluation?.refusedValuePath !== undefined)
      return undefined;
    const cell = table instanceof LayoutRegisters ? table.readCell(slot) : undefined;
    if (hasStableScalars) {
      const field = findProjectedField(root, member.rule.pointer);
      hasStableScalars = field?.strategy === 'terminal' && !field.isClosing &&
        field.transition === undefined && !field.openingLoad &&
        field.source.slot === slot && Object.is(field.held, register.value) &&
        isScalar(register.value) && register.key.inputs.every(isScalar);
    }
    cells.push(
      cell && !register.isFormula && !register.isInitialHold && !register.evaluation
        ? cell
        : { value: { key: register.key, strategy: register.strategy, value: register.value, isFormula: false } },
    );
  }
  return { bindings, cells, hasStableScalars };
}

/** Whether a read can be carried without retaining a compound projection. */
function isScalar(value: unknown): boolean {
  return value === null || (typeof value !== 'object' && typeof value !== 'function');
}
