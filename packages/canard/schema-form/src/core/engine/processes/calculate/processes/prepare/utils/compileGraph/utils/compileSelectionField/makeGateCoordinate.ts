import type { CompileUnit } from '../../../../types/compileUnit';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { reachExternal } from './reachExternal';

/** Place a condition in the coordinates of the graph that reads its decision. */
export function makeGateCoordinate(unit: CompileUnit, owner: CompileUnit, at: number, negated: boolean): GateCoordinate {
  const coordinate = { occurrence: unit === owner ? at : reachExternal(unit, owner, at), negated };
  if (coordinate.occurrence <= -2) (unit.gateCoordinates ??= []).push(coordinate);
  return coordinate;
}

