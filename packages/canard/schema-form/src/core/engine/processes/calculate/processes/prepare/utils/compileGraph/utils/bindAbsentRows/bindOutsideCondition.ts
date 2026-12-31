import { sameList } from '../../../../../../../../foundations/utils/compute/sameList';
import type {
  GateInput,
  ReadInput,
} from '../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_EXPRESSION_KEY,
  CONDITION_LITERAL_KEY,
} from '../../../../constants/gateCondition';
import { decideOnce } from './decideOnce';
import type { Decision, ReadFact, RowReader } from './types/rowReader';

/** The decision on a condition that asks for something of a row that is not there. */
const UNDECIDED: Decision = () => undefined;

/**
 * Bind a condition that a row or a field in it states. A tag and an `if` ask the row.
 * @param condition - The condition.
 * @param known - The conditions bound so far; gains this one. One that reads the same is asked once in a selection.
 * @param readArgument - Reads an argument of it; undefined for one that asks the row.
 * @returns Its decision; none where it asks the row, or when the expression throws, which no row is there to report.
 */
export function bindOutsideCondition(
  condition: GateInput['condition'],
  known: RowReader['conditions'],
  readArgument: (argument: ReadInput) => ReadFact | undefined,
): Decision {
  if (CONDITION_LITERAL_KEY in condition) return () => condition.literal;
  if (!(CONDITION_EXPRESSION_KEY in condition)) return UNDECIDED;
  const { expression } = condition;
  const reads = expression.reads.map(readArgument);
  if (!reads.every((read) => read !== undefined)) return UNDECIDED;
  const bound = known.get(expression) ?? [];
  known.set(expression, bound);
  const held = bound.find((each) => sameList(each.reads, reads));
  if (held) return held.decide;
  const decision = decideOnce(expression, reads);
  bound.push({ reads, decide: decision });
  return decision;
}
