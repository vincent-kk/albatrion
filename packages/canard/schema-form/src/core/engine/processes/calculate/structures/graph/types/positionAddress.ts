/** The suffix of an address whose supplier can change as rows move or a property expands. */
export interface PositionAddress {
  /** The list, recursive property or object where the remaining descent starts in this graph. */
  readonly start: number;
  /** The steps from that place: a canonical number can also name an object key. */
  readonly path: readonly (string | number)[];
  /**
   * Present when the address ends at a row of a list that can trim its output, which a later row can take away or give
   * back.
   */
  readonly isTrimmable?: true;
  /**
   * Present when the cell tells whether a row stands at the end of the address, and not what it shows. It counts the rows the list
   * has, as `push` does, and reads no output, so nothing is kept up to date for it.
   */
  readonly isRowQuestion?: true;
}
