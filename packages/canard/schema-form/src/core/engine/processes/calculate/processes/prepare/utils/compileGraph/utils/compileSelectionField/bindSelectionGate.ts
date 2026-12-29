import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindGateOccurrence } from './bindGateOccurrence';
import { makeGateCoordinate } from './makeGateCoordinate';

/**
 * Bind one authored condition at its host, and return the requested polarity.
 * @param unit - The template of the contribution.
 * @param field - Its representative occurrence.
 * @param definition - The condition and prerequisites bound by the blueprint.
 * @param context - The whole form's context coordinate.
 * @returns Its coordinate, or an unsupported read name.
 */
export function bindSelectionGate(
  unit: CompileUnit,
  field: number,
  definition: GateInput,
  context: number,
): GateCoordinate | string {
  const bound = bindGateOccurrence(unit, field, definition, context);
  return typeof bound === 'string'
    ? bound
    : makeGateCoordinate(bound.occurrence, definition);
}
