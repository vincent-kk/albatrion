import type { FormulaCell } from '../../../../../types/checkpointRegister';
import type { ModelValue } from '../../../../../../types/modelData';

/**
 * Keep the certificate and replace only the actual held and dependency references.
 * @param cell - Immutable predecessor supplying the same successful computation
 * @param value - Current held value that the component certified
 * @param inputs - Current reads at the exact canonical sweep boundary
 * @returns The old cell when every actual reference also agrees.
 */
export function rebindHeldFormula(cell: FormulaCell, value: ModelValue, inputs: readonly unknown[]): FormulaCell {
  const previous = cell.value;
  const key = inputs.length === previous.key.inputs.length &&
    inputs.every((token, index) => Object.is(token, previous.key.inputs[index]))
    ? previous.key : { declaration: previous.key.declaration, inputs };
  if (Object.is(previous.value, value) && key === previous.key) return cell;
  return { ...cell, value: { ...previous, key, value } };
}
