import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_EXPRESSION_KEY,
  CONDITION_PROPERTY_KEY,
  READ_INPUT_CONTEXT_KEY,
} from '../../../../constants/gateCondition';

/** A condition that holds for some values of one place, or for all values but these. */
interface Comparison {
  /** Names the place: equal for two that read the same one. */
  readonly place: string;
  readonly values: readonly unknown[];
  readonly isOutside?: true;
}

/** What is known of the conditions that were met, by their names. */
interface ExclusionReader {
  /** Keep a condition that compares one place with values. */
  note(name: string, gate: GateInput, climbSteps: number): void;
  /** Tell whether two conditions compare one place so that no value of it lets both hold. */
  excludes(one: string, other: string): boolean;
}

/** Create what tells two conditions that never hold at once: two values of a tag or of a field, or one value and all others. */
export function createExclusionReader(): ExclusionReader {
  const known = new Map<string, Comparison>();
  return {
    note(name, gate, climbSteps) {
      const comparison = readComparison(gate, climbSteps);
      if (comparison) known.set(name, comparison);
    },
    excludes(one, other) {
      const [left, right] = [known.get(one), known.get(other)];
      return (
        left !== undefined &&
        right !== undefined &&
        left.place === right.place &&
        !(left.isOutside && right.isOutside) &&
        (left.isOutside || right.isOutside ? isWithin(left, right) : !sharesValue(left, right))
      );
    },
  };
}

/** Read the place and the values of a condition that compares one place, or undefined for any other one. */
function readComparison(
  { condition }: GateInput,
  climbSteps: number,
): Comparison | undefined {
  if (CONDITION_PROPERTY_KEY in condition)
    return {
      place: JSON.stringify([climbSteps, [condition.property]]),
      values: condition.values,
    };
  if (!(CONDITION_EXPRESSION_KEY in condition)) return undefined;
  const { literals, differsFrom, reads } = condition.expression;
  const values = literals ?? differsFrom;
  if (!values || reads.length !== 1) return undefined;
  const [read] = reads;
  if (READ_INPUT_CONTEXT_KEY in read) return undefined;
  const from = 'climbSteps' in read ? climbSteps + read.climbSteps : FROM_ROOT;
  return {
    place: JSON.stringify([from, read.steps]),
    values,
    ...(differsFrom && { isOutside: true }),
  };
}

/** Tell whether two conditions hold for some value both. */
const sharesValue = (left: Comparison, right: Comparison): boolean =>
  left.values.some((value) => right.values.includes(value));

/** Tell whether every value for which one of two holds is among those for which the other one fails. */
const isWithin = (left: Comparison, right: Comparison): boolean => {
  const [inside, outside] = left.isOutside ? [right, left] : [left, right];
  return inside.values.every((value) => outside.values.includes(value));
};

/** Stands for the steps out of a place that is told from the root. */
const FROM_ROOT = '#';
