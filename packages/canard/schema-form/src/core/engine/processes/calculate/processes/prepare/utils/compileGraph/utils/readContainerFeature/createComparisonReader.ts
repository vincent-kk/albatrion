import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_EXPRESSION_KEY,
  CONDITION_PROPERTY_KEY,
  READ_INPUT_CONTEXT_KEY,
} from '../../../../constants/gateCondition';

/** A condition that holds for some values of one place, or for all values but these. */
export interface Comparison {
  /** Names the place: equal for two that read the same one. */
  readonly place: string;
  readonly values: readonly unknown[];
  readonly isOutside?: true;
}

/** What is known of the conditions that were met, by their names. */
interface ComparisonReader {
  /** Keep a condition that compares one place with values. */
  note(name: string, gate: GateInput, climbSteps: number): void;
  /** Read what a condition compares; undefined for one that says something else. */
  read(name: string): Comparison | undefined;
}

/** Create what tells which conditions compare one place with values. */
export function createComparisonReader(): ComparisonReader {
  const known = new Map<string, Comparison>();
  return {
    note(name, gate, climbSteps) {
      const comparison = readComparison(gate, climbSteps);
      if (comparison) known.set(name, comparison);
    },
    read: (name) => known.get(name),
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

/** Stands for the steps out of a place that is told from the root. */
const FROM_ROOT = '#';
