import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { GateNumbers } from '../../../../types/compileUnit';

/**
 * Number a condition by its authored address, the kind of its condition and the conditions it needs with their distances
 * from it. Its own distance from the reader and the polarity the reader asks for do not count, so all who read one decision
 * at one host get one number.
 * @param numbers - The numbers given so far; gains a new one for a condition not met before.
 * @param gate - The condition.
 */
export function readGateNumber(numbers: GateNumbers, gate: GateInput): number {
  const { byText, byGate } = numbers;
  const known = byGate.get(gate);
  if (known !== undefined) return known;
  const { condition, schemaPath, host, prerequisites } = gate;
  const text = JSON.stringify([
    schemaPath,
    Object.keys(condition)[0],
    prerequisites.map((required) => [
      readGateNumber(numbers, required),
      required.negated,
      required.host.climbSteps - host.climbSteps,
    ]),
  ]);
  const number = byText.get(text) ?? byText.size;
  byText.set(text, number);
  byGate.set(gate, number);
  return number;
}
