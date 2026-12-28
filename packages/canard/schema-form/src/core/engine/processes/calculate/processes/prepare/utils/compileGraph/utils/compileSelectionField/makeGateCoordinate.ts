import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { crossesRecursion } from '../resolveRead/utils/crossesRecursion';
import { bindGateRead } from './bindGateRead';
import { reachExternal } from './reachExternal';

/**
 * Place a condition in the coordinates of the graph that reads its decision.
 * @param unit - The reading template; completes a coordinate outside it once every template has its final count.
 * @param bound - The template and coordinate holding the evaluator.
 * @param definition - The authored condition, whose polarity and owner the coordinate keeps.
 * @param field - The local occurrence that needs the decision.
 * @param from - Distance from the original contribution to this reader.
 * @returns The coordinate.
 */
export function makeGateCoordinate(
  unit: CompileUnit,
  [owner, at]: [CompileUnit, number],
  definition: GateInput,
  field: number,
  from = 0,
): GateCoordinate {
  const { negated, isOfField } = definition;
  const coordinate: GateCoordinate = {
    occurrence: unit === owner
      ? at
      : crossesRecursion(unit, owner)
        ? bindGateRead(unit, field, definition, from)
        : reachExternal(unit, owner, at),
    negated,
    ...(isOfField && { isOfField }),
  };
  if (coordinate.occurrence <= -2)
    (unit.gateCoordinates ??= []).push(coordinate);
  return coordinate;
}
