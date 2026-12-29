import type {
  GateInput,
  ReadInput,
} from '../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_EXPRESSION_KEY,
  CONDITION_LITERAL_KEY,
} from '../../../../constants/gateCondition';
import { evaluateCondition } from '../compileSelectionField/evaluateCondition';
import type { Decision, RowReader } from './types/rowReader';

/** The decision on a condition that asks for something of a row that is not there. */
const UNDECIDED: Decision = () => undefined;

/**
 * Bind a condition that a row states itself. A tag and an `if` ask the row.
 * @param condition - The condition.
 * @param readArgument - Reads an argument of it; undefined for one that asks the row.
 * @returns Its decision; none where it asks the row, or when the expression throws, which no row is there to report.
 */
export function bindOutsideCondition(
  condition: GateInput['condition'],
  readArgument: (
    argument: ReadInput,
  ) => ReturnType<RowReader['readArgument']>,
): Decision {
  if (CONDITION_LITERAL_KEY in condition) return () => condition.literal;
  if (!(CONDITION_EXPRESSION_KEY in condition)) return UNDECIDED;
  const reads = condition.expression.reads.map(readArgument);
  if (!reads.every((read) => read !== undefined)) return UNDECIDED;
  return (facts) => {
    try {
      return evaluateCondition({ condition }, reads.map((read) => read(facts)));
    } catch {
      return undefined;
    }
  };
}
