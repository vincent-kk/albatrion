/** A loop across an array boundary: outer members in the enclosing graph, inner members in the item template of the array. */
export interface XLoop<T> {
  /** The enclosing graph holding the loop's outer members. */
  graph: T;
  /** The array occurrence in `graph` whose item template holds the inner members. */
  array: number;
  /** The loop's members in `graph`, as local indices. */
  outerMembers: number[];
  /** The item template of `array`. */
  template: T;
  /** The loop's members in `template`, as local indices. */
  innerMembers: number[];
}
