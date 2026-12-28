import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import { nameGate } from '../../compileSelectionField/nameGate';

/**
 * Spell a condition as the enclosing unit sees it: which one, its polarity, how far out it stands and whether it is the
 * `active` of a field.
 * @param gate - The condition.
 * @returns The same text for two conditions that always decide the same.
 */
export const describeCondition = (gate: GateInput): string =>
  nameGate(gate) +
  (gate.negated ? '!' : '@') +
  gate.host.climbSteps +
  (gate.isOfField ? 'f' : '');
