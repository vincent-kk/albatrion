import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { nameGate } from '../compileSelectionField/nameGate';

/**
 * Name a condition with the side on which it has to hold and the object it is told from. Two are one when they ask the same there.
 * @param gate - The condition.
 * @param around - The steps from the field to the host of the joined condition whose list it is in.
 */
export const nameHeldGate = (gate: GateInput, around = 0): string =>
  `${gate.negated ? '!' : '@'}${around + gate.host.climbSteps} ${nameGate(gate)}`;
