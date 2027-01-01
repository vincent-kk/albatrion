import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { ExpressionInput } from '../../../../../structures/contract/types/graphInput';
import type { BoundControl } from '../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../types/compileUnit';
import { resolveArgument } from './resolveArgument';

/**
 * Bind the arguments of a formula, one coordinate for each in the order of the expression, without choosing a formula for the
 * address.
 * @param unit - The unit of the field; its `holders` gain the coordinates.
 * @param field - The field the formula belongs to.
 * @param expression - The authored formula.
 * @param contextSlot - The occurrence of the whole form context.
 * @returns The bound formula.
 */
export function bindControl(
  unit: CompileUnit,
  field: number,
  expression: ExpressionInput,
  contextSlot: number,
): BoundControl {
  const reads = expression.reads.map((read) =>
    resolveArgument(unit, read, field, contextSlot),
  );
  unit.holders.push(reads);
  return {
    expression,
    reads,
    declaration: {
      schemaPath: expression.schemaPath,
      kind: CONTROL_KEY.derived,
    },
  };
}
