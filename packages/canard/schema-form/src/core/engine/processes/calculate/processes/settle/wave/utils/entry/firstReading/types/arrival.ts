/** A row or an object the input brought to an address, with what stood there. */
export interface Arrival {
  /** The row, a recursive region opened in one, or the object. */
  readonly root: number;
  /** What stood at the address of the root before the input; undefined where nothing did. */
  readonly occupant: number | undefined;
}
