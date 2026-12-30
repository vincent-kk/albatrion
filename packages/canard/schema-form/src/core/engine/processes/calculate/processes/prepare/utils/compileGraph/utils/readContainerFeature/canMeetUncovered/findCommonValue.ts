import type { Comparison } from '../createComparisonReader';
import type { AskedCondition } from './nameVariable';

/** Stands for a value that no condition names. */
const OTHER_VALUE = Symbol('other value');

/**
 * Tell whether one value answers some conditions and none of some lists of others. All of them ask one thing (`nameVariable`).
 * @param asked - The conditions that have to be answered.
 * @param refused - Lists of which each has to have one that is not answered.
 * @param read - Reads what a condition compares. One that compares nothing can hold and can fail.
 */
export function findCommonValue(
  asked: readonly AskedCondition[],
  refused: readonly (readonly AskedCondition[])[],
  read: (name: string) => Comparison | undefined,
): boolean {
  const named = [...asked, ...refused.flat()].flatMap(
    ([name]) => read(name)?.values ?? [],
  );
  const isAnswered =
    (value: unknown) =>
    ([name, holds]: AskedCondition): boolean => {
      const comparison = read(name);
      if (!comparison) return holds === (value === OTHER_VALUE);
      const isNamed = comparison.values.includes(value);
      return holds === (isNamed !== (comparison.isOutside === true));
    };
  // For a condition that compares nothing, `OTHER_VALUE` lets it hold and `undefined` lets it fail.
  return [...named, OTHER_VALUE, undefined].some(
    (value) =>
      asked.every(isAnswered(value)) &&
      !refused.some((list) => list.every(isAnswered(value))),
  );
}
