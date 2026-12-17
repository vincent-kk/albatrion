import type { CompileUnit } from '../../../../types/compileUnit';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { bindGateOccurrence } from './bindGateOccurrence';
import { makeGateCoordinate } from './makeGateCoordinate';

/**
 * Bind one authored condition by resolved host and raw target, and return the requested polarity.
 * @param unit - The template of the contribution.
 * @param field - Its representative occurrence.
 * @param definition - The condition and prerequisites bound by the blueprint.
 * @param context - The whole form's context coordinate.
 * @returns Its local or external coordinate, or an unsupported read name.
 */
export function bindSelectionGate(unit: CompileUnit, field: number, definition: GateInput, context: number): GateCoordinate | string {
  const bound = bindGateOccurrence(unit, field, definition, context);
  if (typeof bound === 'string') return bound;
  return makeGateCoordinate(unit, bound[0], bound[1], definition.negated);
}

