import type {
  BlueprintGate,
  GateWays,
} from '../../../../../../../../structures/blueprint';
import { joinAsked } from './joinAsked';

/** Ask that a condition does not choose its piece, which is so as well while it throws. */
const refuse = (gate: BlueprintGate): BlueprintGate =>
  Object.freeze({ ...gate, isRefused: true });

/**
 * Tell what a piece asks to leave its alternative the container: one of its conditions does not hold, or it takes the container
 * itself. A later condition is decided only where the earlier hold, so each stands behind them; that costs one joined condition
 * for each and writes none out twice.
 * @param known - The joined conditions (`joinGates`).
 * @param gates - The conditions that choose the piece, outermost first; at least one.
 * @param inside - What the piece asks itself to take the container; undefined where it never does.
 */
export function judgePiece(
  known: Map<string, GateWays>,
  [gate, ...rest]: readonly BlueprintGate[],
  inside: readonly BlueprintGate[] | undefined,
): readonly BlueprintGate[] {
  const further = rest.length > 0 ? judgePiece(known, rest, inside) : inside;
  return joinAsked(known, [
    [refuse(gate)],
    ...(further ? [[gate, ...further]] : []),
  ]);
}
