import type { BlueprintGate, GateWays } from '../../../types/node';
import { joinGates } from '../../gates/joinGates';

/**
 * Join lists of which one has to hold (`joinGates`) into what a place asks. All of it counts as passed while nothing is decided,
 * and none of it is asked before the rest: each piece bars the container by itself.
 * @param known - The joined conditions.
 * @param lists - What each choice asks; at least one asks something.
 */
export const joinAsked = (
  known: Map<string, GateWays>,
  lists: readonly (readonly BlueprintGate[])[],
): readonly BlueprintGate[] =>
  joinGates(known, lists.flat()[0].schemaPath, lists).map((gate) =>
    gate.isAssumed ? gate : Object.freeze({ ...gate, isAssumed: true }),
  );
