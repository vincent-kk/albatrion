/** A loop across an array boundary: G in the enclosing graph g, Y in the item template T of array A. */
export interface XLoop<T> {
  /** The enclosing graph holding the loop's outer members. */
  g: T;
  /** The array occurrence in `g` whose item template holds the inner members. */
  array: number;
  /** The loop's members in `g`, as local indices. */
  G: number[];
  /** The item template of `array`. */
  T: T;
  /** The loop's members in `T`, as local indices. */
  Y: number[];
}
