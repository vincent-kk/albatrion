import { PointerOperator, readPointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { DerivedResult } from '../../../../types/derivedResult';
import type { DerivedEquation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';

/**
 * Decide, when a completed component's formula cell is certified, whether the cell is kept in the
 * scalar form: a whole-source terminal result whose value and recorded inputs are primitives (or the
 * context object read through a context pointer). Its clauses are the whole condition; the
 * certificate's sign stores the answer, and a later Solve that finds a negative sign attempts the
 * component again instead of testing current data.
 * @param member - The completed formula occurrence
 * @param register - The member's register in the completed prefix
 * @param field - The projection at the member's pointer after the component completed
 * @param context - The Solve's context object
 * @returns True when the projection holds the register's primitive value as its terminal source
 */
export function isScalarCellForm(
  member: DerivedEquation,
  register: DerivedResult,
  field: ProjectedField | undefined,
  context: unknown,
): boolean {
  return field?.strategy === 'terminal' && !field.isClosing &&
    field.transition === undefined && !field.openingLoad &&
    field.source.slot === member.rule.source.slot && field.source.storage === 'whole' &&
    !field.terminalSource && !field.equationChildren &&
    Object.is(field.held, register.value) && Object.is(field.raw, register.value) &&
    isScalar(register.value) && register.key.inputs.every((token, ordinal) =>
      isScalar(token) || (Object.is(token, context) &&
        readPointerSegment(member.rule.reads[ordinal], 0) === PointerOperator.Context));
}

/** A primitive keeps its identity without observing a compound version. */
function isScalar(value: unknown): boolean {
  return value === null || (typeof value !== 'object' && typeof value !== 'function');
}
