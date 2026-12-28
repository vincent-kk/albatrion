import type { BlueprintGate } from '../../../../../../../../../structures/blueprint';
import type {
  ContributionInput,
  GateInput,
} from '../../../../../../../structures/contract/types/graphInput';
import type { GateNumbers } from '../../../../../types/compileUnit';
import type { RootSite } from '../../../../../types/templatePlace';
import type { Questions } from './createQuestions';
import { describeCondition } from './describeCondition';
import { isOutside } from './isOutside';

/**
 * Ask whether the conditions a recursive property states itself hold. The property stays with its place, and so do they; the
 * fields below still need each of them apart from the conditions around, because one that chooses a branch by a tag leaves a
 * field unset where the other kinds leave it out.
 * @param sites - The declarations of the property.
 * @param numbers - The conditions the compilation has numbered.
 * @param ask - Adds a question.
 * @returns A function that gives the own conditions of a contribution as answers.
 */
export function createOwnQuestions(
  sites: readonly RootSite[],
  numbers: GateNumbers,
  ask: Questions['ask'],
): (contribution: ContributionInput) => BlueprintGate[] {
  const lists = new Map<string, Map<string, readonly GateInput[]>>();
  for (const { ways } of sites)
    for (const { contributions } of ways)
      for (const { gates } of contributions)
        collectOwnConditions(gates, numbers, lists);
  const questions = new Map<string, number>();
  /** One condition has one answer, whichever declaration brought it to the property. */
  const askOnce = (name: string): number => {
    const known = questions.get(name) ?? ask([...lists.get(name)!.values()]);
    questions.set(name, known);
    return known;
  };
  return ({ gates, authored: { declaration } }) => {
    const names = gates.filter((gate) => !isOutside(gate)).map(nameCondition);
    return declaration.gates
      .filter((gate) => gate.hostEdges.length === 0 && !isAlwaysOn(gate))
      .map(({ isNegated, ...gate }, index) => ({
        ...gate,
        schemaPath: gate.schemaPath + (isNegated ? '!' : ''),
        answer: {
          index: askOnce(names[index]),
          isTagged: gate.kind === 'discriminator',
          authoredPaths: [gate.schemaPath],
        },
      }));
  };
}

/** Add under the name of each own condition the conditions with which it stands: those around, and the own ones before it. */
function collectOwnConditions(
  gates: readonly GateInput[],
  numbers: GateNumbers,
  lists: Map<string, Map<string, readonly GateInput[]>>,
): void {
  const around = gates.filter(isOutside);
  const own = gates.filter((gate) => !isOutside(gate));
  const outside = around.map((gate) => describeCondition(numbers, gate)).join();
  own.forEach((gate, index) => {
    const name = nameCondition(gate);
    const known = lists.get(name) ?? new Map<string, readonly GateInput[]>();
    lists.set(name, known);
    const text = outside + ' / ' + describeCondition(numbers, gate);
    if (!known.has(text))
      known.set(text, [...around, ...own.slice(0, index + 1)]);
  });
}

/** Name an own condition by its address and polarity. */
const nameCondition = ({ schemaPath, negated }: GateInput): string =>
  (negated ? '!' : '@') + schemaPath;

/** Tell an `active` written as `true`, which decides nothing. */
const isAlwaysOn = (gate: BlueprintGate): boolean =>
  gate.kind === 'active' &&
  gate.condition === true &&
  !gate.isNegated &&
  !gate.appliesWhen;
