/** A run-owned set of observed slot queries. */
export interface ReplayReferences {
  readonly slots: Set<string>;
  readonly lookups: ((slot: string) => unknown)[];
}
