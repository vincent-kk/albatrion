import type {
  ExpressionInput,
  ReadInput,
} from '../../../../../../../structures/contract/types/graphInput';
import type { PlaceAnswer } from '../../../../../../../structures/graph/types/graphAdmission';

/** Tells a decision from what a selection reads; undefined while there is none, which neither polarity accepts. */
export type Decision = (facts: readonly unknown[]) => boolean | undefined;

/** Tells from what a selection reads whether a condition stands as a declaration needs it. */
export type Guard = (facts: readonly unknown[]) => boolean;

/** Reads one argument from what a selection reads. The same occurrence has the same reader. */
export type ReadFact = (facts: readonly unknown[]) => unknown;

/** A condition with what it reads outside. */
export interface OutsideCondition {
  readonly reads: readonly ReadFact[];
  readonly decision: Decision;
}

/** Reads for the rows of a list, which can itself lie in a row that is not there. */
export interface RowReader {
  /** Read what the graph that holds the list answers to the template of its rows. */
  readonly readAnswer: (answer: PlaceAnswer) => Decision;
  /**
   * Read an argument by its distance from a field of that graph.
   * @param depth - How far the field lies below the root of the graph.
   * @returns Undefined where it asks for something of a row that is not there.
   */
  readonly readArgument: (
    argument: ReadInput,
    depth: number,
  ) => ReadFact | undefined;
  /** The conditions already bound for the list that is there, by expression: every row and field below shares them. */
  readonly conditions: Map<ExpressionInput, OutsideCondition[]>;
}
