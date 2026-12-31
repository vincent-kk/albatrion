import type {
  ExpressionInput,
  ReadInput,
} from '../../../../../../../structures/contract/types/graphInput';
import type { PlaceAnswer } from '../../../../../../../structures/graph/types/graphAdmission';
import type { PlacedStanding } from '../../../../../../../structures/graph/types/relation';

/**
 * Tells a decision from what a selection reads. Neither polarity accepts the two others: undefined where the condition asks the
 * row that is not there, so that any answer can come, and null where the expression throws, which chooses nothing in a row
 * that is there either.
 */
export type Decision = (
  facts: readonly unknown[],
) => boolean | null | undefined;

/** Tells from what a selection reads whether a condition stands as a declaration needs it. */
export type Guard = (facts: readonly unknown[]) => boolean;

/** Tells from what a selection reads where a declaration stands at a place; undefined while nothing decided it. */
export type ReadStanding = (
  facts: readonly unknown[],
) => PlacedStanding | undefined;

/** Reads one argument from what a selection reads. The same occurrence has the same reader. */
export type ReadFact = (facts: readonly unknown[]) => unknown;

/** A condition with what it reads outside. */
export interface OutsideCondition {
  /** What the decision takes, in its order. */
  readonly reads: readonly ReadFact[];
  /** Tells from these whether the condition holds. */
  readonly decision: Decision;
}

/** Reads for the rows of a list, which can itself lie in a row that is not there. */
export interface RowReader {
  /** Read what the graph that holds the list answers to the template of its rows. */
  readonly readAnswer: (answer: PlaceAnswer) => Decision;
  /** Read where the graph that holds the list puts a declaration of the template of its rows. */
  readonly readStanding: (answer: PlaceAnswer) => ReadStanding;
  /**
   * Read an argument by its distance from a field of that graph.
   * @param depth - How far the field lies below the root of the graph.
   * @returns Undefined where it asks for something of a row that is not there.
   */
  readonly readArgument: (
    argument: ReadInput,
    depth: number,
  ) => ReadFact | undefined;
  /**
   * On a row that is not there, the outermost such row around it, itself where none is. It reads the arguments of all rows in it, so
   * that they do not climb through those between.
   */
  readonly outermost?: {
    /** How far the root of this row lies below the root of that one. */
    readonly distance: number;
    readonly find: () => RowReader['readArgument'];
  };
  /**
   * Read whether a row stands at a place of the list.
   * @returns Undefined where the list itself lies in a row that is not there.
   */
  readonly readRow: (place: number) => ReadFact | undefined;
  /** The conditions already bound for the list that is there, by expression: every row and field below shares them. */
  readonly conditions: Map<ExpressionInput, OutsideCondition[]>;
}
