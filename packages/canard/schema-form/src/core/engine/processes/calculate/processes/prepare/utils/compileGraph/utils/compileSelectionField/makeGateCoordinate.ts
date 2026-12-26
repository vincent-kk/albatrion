import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { reachExternal } from './reachExternal';

/**
 * Place a condition in the coordinates of the graph that reads its decision.
 * @param unit - The reading template; completes a coordinate outside it once every template has its final count.
 * @param owner - The template that holds the condition.
 * @param at - The condition in `owner`.
 * @param definition - The authored condition, whose polarity and owner the coordinate keeps.
 * @returns The coordinate.
 */
export function makeGateCoordinate(
  unit: CompileUnit,
  owner: CompileUnit,
  at: number,
  { negated, isOfField }: GateInput,
): GateCoordinate {
  const coordinate: GateCoordinate = {
    occurrence: unit === owner ? at : reachExternal(unit, owner, at),
    negated,
    ...(isOfField && { isOfField }),
  };
  if (coordinate.occurrence <= -2)
    (unit.gateCoordinates ??= []).push(coordinate);
  return coordinate;
}
