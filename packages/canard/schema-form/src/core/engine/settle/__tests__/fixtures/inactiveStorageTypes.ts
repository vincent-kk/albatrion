/** Raw data belonging to one installed, inactive storage owner. */
export interface InactiveStorageRow {
  /** Typed storage address, distinguishing named and positional segments. */
  readonly address: readonly (string | number)[];
  /** Authored owner used to distinguish multiple slots on the same route. */
  readonly owner: string;
  /** Own stored source, excluding source owned by separate descendant slots. */
  readonly value: unknown;
  /** Installed extent of a split array. */
  readonly extent?: number;
}
