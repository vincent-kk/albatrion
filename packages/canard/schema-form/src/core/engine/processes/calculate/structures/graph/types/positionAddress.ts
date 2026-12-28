/** The address a position cell stands for, from the first list it reads a position of. */
export interface PositionAddress {
  /** The list, in the cell's own graph. */
  readonly array: number;
  /** The steps from the list: a position as a number, a name as a string. */
  readonly path: readonly (string | number)[];
  /**
   * Present when the address ends at a row of a list that can trim its output, which a later row can take away or give
   * back.
   */
  readonly trims?: true;
}
