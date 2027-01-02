import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type {
  BlueprintGate,
  GateWays,
} from '../../../../../../structures/blueprint';

/** One answer for each joined condition, whose ways can name others. */
const known = new WeakMap<GateWays, boolean>();

/**
 * Tell whether the `active`s of fields alone can open a condition (`GateInput.isOfField`).
 * @param gate - The condition; one over several ways is opened by them when one way needs nothing else.
 */
export function isOfField(gate: BlueprintGate): boolean {
  if (gate.kind !== 'ways')
    return gate.kind === CONTROL_KEY.active && !gate.isFragmentActive;
  const { condition } = gate;
  const answer =
    known.get(condition) ?? condition.lists.some((list) => list.every(isOfField));
  known.set(condition, answer);
  return answer;
}
