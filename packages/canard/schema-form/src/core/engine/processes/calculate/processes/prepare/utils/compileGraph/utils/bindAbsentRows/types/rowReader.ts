import type { ReadInput } from '../../../../../../../structures/contract/types/graphInput';
import type { PlaceAnswer } from '../../../../../../../structures/graph/types/graphAdmission';

/** Tells a decision from what a selection reads; undefined while there is none, which neither polarity accepts. */
export type Decision = (facts: readonly unknown[]) => boolean | undefined;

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
  ) => ((facts: readonly unknown[]) => unknown) | undefined;
}
