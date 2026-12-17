/** Registered resolver services scoped to one operation's preceding commit. */
export interface DepartureCallbacks {
  /** Read the previous preorder used by the operation's eligible departures. */
  order(ids: readonly number[]): number[];
  /** Resolve one eligible occurrence, yielding its last defined replacement. */
  resolve(id: number): unknown;
}
