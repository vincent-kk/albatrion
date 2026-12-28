import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import type { GateNumbers } from '../../../../../types/compileUnit';
import { readGateNumber } from '../../compileSelectionField/readGateNumber';

/**
 * Spell a condition as the enclosing unit sees it: which one, its polarity, how far out it stands and whether it is the
 * `active` of a field.
 * @param numbers - The conditions the compilation has numbered.
 * @param gate - The condition.
 * @returns The same text for two conditions that always decide the same.
 */
export const describeCondition = (
  numbers: GateNumbers,
  gate: GateInput,
): string =>
  readGateNumber(numbers, gate) +
  (gate.negated ? '!' : '@') +
  gate.host.climbSteps +
  (gate.isOfField ? 'f' : '');
