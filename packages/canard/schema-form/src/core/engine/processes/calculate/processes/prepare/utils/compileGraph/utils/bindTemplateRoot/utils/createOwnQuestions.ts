import type {
  BoundDeclaration,
  ContributionInput,
  GateInput,
} from '../../../../../../../structures/contract/types/graphInput';
import type { RootSite } from '../../../../../types/templatePlace';
import type { Questions } from './createQuestions';
import { describeCondition } from './describeCondition';
import { isOutside } from './isOutside';

/**
 * Ask whether the conditions a recursive property states itself hold. The property stays with its place, and so do they; the
 * fields below still need each of them apart from the conditions around, because one that chooses a branch by a tag leaves a
 * field unset where the other kinds leave it out.
 * @param sites - The declarations of the property.
 * @param asked - The questions of the template; gains one for each own condition.
 * @returns A function that gives the answer for each own condition of a contribution.
 */
export function createOwnQuestions(
  sites: readonly RootSite[],
  { questions: all, ask }: Questions,
): (contribution: ContributionInput) => NonNullable<BoundDeclaration['own']> {
  const lists = new Map<string, Map<string, readonly GateInput[]>>();
  for (const { ways } of sites)
    for (const { contributions } of ways)
      for (const { gates } of contributions) collectOwnConditions(gates, lists);
  const questions = new Map<string, number>();
  /** One condition has one answer, whichever declaration brought it to the property. */
  const askOnce = (name: string): number => {
    const known = questions.get(name) ?? ask([...lists.get(name)!.values()]);
    questions.set(name, known);
    return known;
  };
  return ({ gates }) =>
    new Map(
      gates
        .filter((gate) => !isOutside(gate))
        .map((gate) => {
          const index = askOnce(nameCondition(gate));
          const isImplied = all[index].isImplied === true;
          return [gate, { index, isImplied, authoredPaths: [gate.schemaPath] }];
        }),
    );
}

/**
 * Add under the name of each own condition the conditions with which it stands: those around, and the own ones before it.
 * Two ways to it differ when any of these do.
 */
function collectOwnConditions(
  gates: readonly GateInput[],
  lists: Map<string, Map<string, readonly GateInput[]>>,
): void {
  const around = gates.filter(isOutside);
  const own = gates.filter((gate) => !isOutside(gate));
  own.forEach((gate, index) => {
    const name = nameCondition(gate);
    const known = lists.get(name) ?? new Map<string, readonly GateInput[]>();
    lists.set(name, known);
    const list = [...around, ...own.slice(0, index + 1)];
    const text = list.map(describeCondition).join();
    if (!known.has(text)) known.set(text, list);
  });
}

/** Name an own condition by its address and polarity. */
const nameCondition = ({ schemaPath, negated }: GateInput): string =>
  (negated ? '!' : '@') + schemaPath;
