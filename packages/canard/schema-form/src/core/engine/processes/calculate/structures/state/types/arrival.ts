/** Where a row of an edited array came from, which decides how conditions first read it. */
export interface Arrival {
  /** The row that stood at its position before the input; undefined past the previous length. */
  readonly occupant: number | undefined;
  /** Whether the input added the row, instead of moving it. */
  readonly isNew: boolean;
}
