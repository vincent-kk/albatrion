/** A run-owned set of reference identities and observed slot queries. */
export interface ReplayReferences {
  readonly objects: WeakMap<object, string>;
  readonly slots: Set<string>;
  readonly lookups: ((slot: string) => unknown)[];
  nextCapture: number;
}
