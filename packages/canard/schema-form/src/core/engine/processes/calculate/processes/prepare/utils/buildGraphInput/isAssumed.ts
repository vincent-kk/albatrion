import type {
  BlueprintGate,
  GateWays,
} from '../../../../../../structures/blueprint';
import { isOfField } from './isOfField';

/** One answer for each joined condition, whose lists can name others. */
const known = new WeakMap<GateWays, boolean>();

/**
 * Tell whether a condition counts as passed while none is decided, for another reason than that `active`s of fields open it
 * (`GateInput.isAssumed`).
 * @param gate - The condition. A joined one counts so when all conditions of one list are passed then.
 */
export function isAssumed(gate: BlueprintGate): boolean {
  if (gate.isAssumed || gate.kind !== 'ways') return gate.isAssumed === true;
  const { condition } = gate;
  const answer =
    known.get(condition) ??
    (!isOfField(gate) &&
      condition.lists.some((list) =>
        list.every((each) => isOfField(each) || isAssumed(each)),
      ));
  known.set(condition, answer);
  return answer;
}
