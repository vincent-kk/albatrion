import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { CONDITION_WAYS_KEY } from '../../../../constants/gateCondition';

/** The condition of a declaration that several ways bring. */
export type JoinedGate = GateInput & {
  readonly condition: Extract<GateInput['condition'], { readonly ways: string }>;
};

/** Tell a condition that holds while one of several ways to a declaration is open. */
export const isJoinedGate = (gate: GateInput): gate is JoinedGate =>
  CONDITION_WAYS_KEY in gate.condition;
